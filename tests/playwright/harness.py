"""Общий стенд Playwright для статического сайта (как на GitHub Pages).

Сервер — http.server из корня репозитория на свободном порту.
Supabase подменяется tests/playwright/fake_supabase.js; внешние запросы (CDN, Render) обрываются,
кроме Google Fonts, чтобы тест не зависел от сети.

Запуск всех проверок:  python tests/playwright/run_all.py
"""
import functools
import http.server
import json
import os
import socketserver
import threading
import time
import traceback

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FAKE_JS = open(os.path.join(os.path.dirname(__file__), 'fake_supabase.js'), encoding='utf-8').read()


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def start_server():
    handler = functools.partial(_Quiet, directory=ROOT)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    # По умолчанию очередь — 5 соединений: под нагрузкой браузер терял часть скриптов страницы
    socketserver.ThreadingTCPServer.request_queue_size = 128
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}'


class Ctx:
    """Контекст браузера: страница, журнал консоли и сети."""

    def __init__(self, browser, base, user=None, viewport=(1440, 900), webgl=True, reduced_motion=False, storage=None):
        args = {'viewport': {'width': viewport[0], 'height': viewport[1]}}
        if reduced_motion:
            args['reduced_motion'] = 'reduce'
        self.ctx = browser.new_context(**args)
        self.base = base
        self.errors, self.failed, self.external = [], [], []
        init = ''
        if user:
            init += f"localStorage.setItem('__fake_user', {json.dumps(json.dumps(user))});"
        for k, v in (storage or {}).items():
            init += f"if(localStorage.getItem({json.dumps(k)})===null) localStorage.setItem({json.dumps(k)}, {json.dumps(v if isinstance(v, str) else json.dumps(v))});"
        if not webgl:
            init += ("const _gc=HTMLCanvasElement.prototype.getContext;"
                     "HTMLCanvasElement.prototype.getContext=function(t){if(/webgl/i.test(t))return null;return _gc.apply(this,arguments)};")
        # В песочнице лаборатории кода подмена не нужна: там нет доступа к localStorage
        self.ctx.add_init_script("if (window.origin !== 'null') {" + init + FAKE_JS + '\n}')
        self.ctx.route('**/*', self._route)
        self.page = self.ctx.new_page()
        self.page.on('console', lambda m: m.type == 'error' and self.errors.append(m.text))
        # Ошибки учебного кода в песочнице (about:srcdoc) — часть урока, а не поломка сайта
        self.page.on('pageerror', lambda e: any(m in (e.stack or '') for m in ('about:srcdoc', 'sandbox/')) or self.errors.append('pageerror: ' + str(e)))
        self.page.on('requestfailed', lambda r: (r.url.startswith(base)) and self.failed.append(r.url))
        self.page.on('response', lambda r: (r.url.startswith(base) and r.status >= 400) and self.failed.append(f'{r.status} {r.url}'))

    def _route(self, route):
        url = route.request.url
        if url.startswith(self.base) or url.startswith('data:') or url.startswith('blob:'):
            return route.continue_()
        if 'fonts.googleapis.com' in url or 'fonts.gstatic.com' in url:
            return route.abort()
        self.external.append(url)
        return route.abort()

    def goto(self, path, wait='load'):
        self.page.goto(self.base + '/' + path.lstrip('/'), wait_until=wait)
        return self.page

    def real_errors(self):
        noise = ('net::ERR_FAILED', 'Failed to load resource', 'ERR_BLOCKED', 'fonts.g')
        return [e for e in self.errors if not any(n in e for n in noise)]

    def close(self):
        self.ctx.close()


class Runner:
    def __init__(self):
        self.results = []

    def run(self, name, fn, *args):
        t = time.time()
        try:
            fn(*args)
            self.results.append((name, True, '', time.time() - t))
            print(f'  PASS  {name}  ({time.time() - t:.1f}s)')
        except Exception as e:  # noqa
            msg = ''.join(traceback.format_exception_only(type(e), e)).strip()
            self.results.append((name, False, msg, time.time() - t))
            print(f'  FAIL  {name}: {msg}')

    def summary(self):
        ok = sum(1 for r in self.results if r[1])
        print(f'\n{ok}/{len(self.results)} passed')
        return ok == len(self.results)


def with_browser(fn):
    srv, base = start_server()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            try:
                return fn(browser, base)
            finally:
                browser.close()
    finally:
        srv.shutdown()


def check(cond, msg):
    if not cond:
        raise AssertionError(msg)

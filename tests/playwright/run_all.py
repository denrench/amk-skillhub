"""Запуск всех Playwright-проверок: python tests/playwright/run_all.py [фильтр]"""
import importlib
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from harness import Runner, with_browser  # noqa: E402

MODULES = [f[:-3] for f in sorted(os.listdir(os.path.dirname(__file__))) if f.startswith('test_') and f.endswith('.py')]


def main(browser, base):
    flt = sys.argv[1] if len(sys.argv) > 1 else ''
    r = Runner()
    for m in MODULES:
        mod = importlib.import_module(m)
        print(f'[{m}]')
        for name, fn in mod.TESTS:
            if flt and flt not in name and flt not in m:
                continue
            r.run(name, fn, browser, base)
    return r.summary()


if __name__ == '__main__':
    sys.exit(0 if with_browser(main) else 1)

"""Run JavaScript regression tests alongside Python on Node-equipped hosts."""
from pathlib import Path
import shutil
import subprocess
import sys

import pytest


WEB = Path(__file__).resolve().parents[1] / "web"


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js required for GridLab")
def test_gridlab():
    subprocess.run(["node", "--check", WEB / "app.js"], check=True)
    subprocess.run(["node", "--test", WEB / "calculators.test.js"], check=True)
    subprocess.run([sys.executable, WEB / "verify.py"], check=True)


def test_site_license():
    assert (WEB / "LICENSE.txt").read_bytes() == (WEB.parent / "LICENSE").read_bytes()

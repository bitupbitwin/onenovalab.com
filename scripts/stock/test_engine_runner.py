import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace
from engine_runner import command, run, validate

class EngineRunnerTests(unittest.TestCase):
    def test_rejects_shell_payloads_and_unknown_method(self):
        for ticker in ("600519; whoami", "../600519", "600519.SS", "６００５１９"):
            with self.assertRaises(ValueError):
                validate("structure-scanner", ticker, "2026-09-18")
        with self.assertRaises(ValueError):
            validate("arbitrary-command", "600519", "2026-09-18")

    def test_rejects_impossible_and_future_dates(self):
        for date in ("2026-02-30", "20260918", (dt.date.today()+dt.timedelta(days=1)).isoformat()):
            with self.assertRaises(ValueError):
                validate("stock-analysis", "600519", date)

    def engine(self, root):
        p = Path(root)/"engine"
        (p/".venv/Scripts").mkdir(parents=True)
        (p/".venv/Scripts/python.exe").touch()
        (p/"analyze_structure.py").touch()
        return p

    def test_commands_do_not_interpolate_a_shell(self):
        with tempfile.TemporaryDirectory() as root:
            engine = self.engine(root)
            args = command("stock-analysis", engine, "600519", "2026-09-18", Path(root)/"result")
            self.assertIn("20260918", args)
            self.assertIn("single-session", args)
            self.assertIsInstance(args, list)

    def test_nonzero_exit_does_not_publish_success(self):
        with tempfile.TemporaryDirectory() as root:
            engine=self.engine(root); out=Path(root)/"result"
            with patch("engine_runner.subprocess.run", return_value=SimpleNamespace(returncode=2)):
                with self.assertRaises(RuntimeError):
                    run("stock-analysis",engine,"600519","2026-09-18",out)
            self.assertFalse((out/"result.json").exists())
            self.assertFalse((out/"output.pending").exists())

    def test_success_publishes_only_current_task_report(self):
        with tempfile.TemporaryDirectory() as root:
            engine=self.engine(root); out=Path(root)/"result"
            def execute(*args, **kwargs):
                kwargs["stdout"].write("# 本次分析\n\n示例报告内容。\n".encode())
                return SimpleNamespace(returncode=0)
            with patch("engine_runner.subprocess.run",side_effect=execute):
                result=run("stock-analysis",engine,"600519","2026-09-18",out)
            self.assertEqual(result["status"],"completed")
            self.assertEqual(json.loads((out/"result.json").read_text(encoding="utf-8"))["ticker"],"600519")
            self.assertIn("本次分析",(out/"report.md").read_text(encoding="utf-8"))
            with self.assertRaises(FileExistsError):
                run("stock-analysis",engine,"600519","2026-09-18",out)

    def test_empty_report_is_failure(self):
        with tempfile.TemporaryDirectory() as root:
            engine=self.engine(root); out=Path(root)/"result"
            with patch("engine_runner.subprocess.run",return_value=SimpleNamespace(returncode=0)):
                with self.assertRaises(RuntimeError):
                    run("stock-analysis",engine,"600519","2026-09-18",out)
            self.assertFalse((out/"result.json").exists())

if __name__=="__main__":
    unittest.main()

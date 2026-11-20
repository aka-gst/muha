from capatrail.scanner import scan_path


def test_python_ast_detects_direct_exec_and_subprocess(tmp_path):
    p = tmp_path / "tool.py"
    p.write_text("import subprocess\nsubprocess.run(['echo','x'])\nexec(payload)\n", encoding="utf-8")
    ids = [f.rule_id for f in scan_path(tmp_path)]
    assert ids.count("CT001") == 1
    assert ids.count("CT003") == 1


def test_python_ast_does_not_treat_method_exec_as_builtin_exec(tmp_path):
    p = tmp_path / "tool.py"
    p.write_text("db.exec(query)\nregex.exec(value)\n", encoding="utf-8")
    assert all(f.rule_id != "CT003" for f in scan_path(tmp_path))


def test_python_ast_detects_from_subprocess_import(tmp_path):
    p = tmp_path / "tool.py"
    p.write_text("from subprocess import run\nrun(['echo','x'])\n", encoding="utf-8")
    assert any(f.rule_id == "CT001" for f in scan_path(tmp_path))

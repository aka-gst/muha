from capatrail import __version__
from capatrail.cli import build_parser


def test_public_brand_identity():
    assert __version__ == "1.0.0"
    parser = build_parser()
    assert parser.prog == "capatrail"


def test_version_flag_reports_public_version(capsys):
    import pytest
    from capatrail.cli import main
    with pytest.raises(SystemExit) as exc:
        main(["--version"])
    assert exc.value.code == 0
    assert capsys.readouterr().out.strip() == "capatrail 1.0.0"

# Baseline workflow

Create an expiring baseline for findings that already exist today:

```bash
capatrail baseline . --output .capatrail-baseline.json
```

Then block only new findings while the baseline remains valid:

```bash
capatrail check . --baseline .capatrail-baseline.json
```

Fingerprints ignore line-number movement, so adding comments above an accepted finding does not make it appear new. Baseline entries expire; regenerate or explicitly review them rather than keeping permanent invisible exceptions.

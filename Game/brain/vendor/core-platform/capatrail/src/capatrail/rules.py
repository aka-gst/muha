from .models import Rule


def _r(id: str, title: str, severity: str, capability: str, pattern: str, description: str, cwe: str) -> Rule:
    n = cwe.removeprefix("CWE-")
    return Rule(id, title, severity, capability, pattern, description, cwe, f"https://cwe.mitre.org/data/definitions/{n}.html")


RULES = [
    _r("CT001", "Shell command execution", "high", "shell.execute", r"\b(?:subprocess\.(?:run|Popen|call|check_output|check_call)|os\.system|child_process\.(?:exec|spawn)|execSync\s*\()", "Executes operating-system commands.", "CWE-78"),
    _r("CT002", "Shell interpreter invocation", "high", "shell.execute", r"(?:['\"](?:bash|sh|zsh|cmd(?:\.exe)?|powershell(?:\.exe)?)['\"]|shell\s*=\s*True)", "Invokes a command shell.", "CWE-78"),
    _r("CT003", "Dynamic code execution", "critical", "shell.execute", r"(?<![\w.])(?:eval|exec)\s*\(", "Executes dynamically constructed code.", "CWE-95"),
    _r("CT004", "HTTP request", "medium", "network.http", r"\b(?:requests\.(?:get|post|put|patch|delete)|httpx\.(?:get|post|put|patch|delete)|fetch\s*\(|axios\.)", "Performs outbound HTTP requests.", "CWE-918"),
    _r("CT005", "Command-line HTTP client", "high", "network.http", r"\b(?:curl|wget)\b", "Uses a command-line HTTP client.", "CWE-78"),
    _r("CT006", "Remote download", "high", "network.download", r"\b(?:wget\s+|curl\s+[^\n]*(?:-o|--output)|urlretrieve\s*\()", "Downloads remote content to local storage.", "CWE-494"),
    _r("CT007", "Potential data upload", "high", "network.upload", r"\b(?:curl\s+[^\n]*(?:-d|--data|-F|--form|--upload-file)|requests\.post\s*\()", "Can transmit local or generated data to a remote endpoint.", "CWE-200"),
    _r("CT008", "Environment secret access", "high", "secrets.environment", r"\b(?:os\.(?:getenv|environ)|process\.env|Deno\.env\.get)\b", "Reads process environment variables that commonly contain secrets.", "CWE-522"),
    _r("CT009", "Hard-coded secret-like assignment", "critical", "secrets.credentials", r"(?i)\b(?:api[_-]?key|access[_-]?token|secret|password|passwd)\b\s*[:=]\s*['\"][^'\"]{8,}['\"]", "Contains a credential-like literal.", "CWE-798"),
    _r("CT010", "SSH key access", "critical", "filesystem.read_sensitive", r"(?:~|/home/[^/]+)?/\.ssh/(?:id_rsa|id_ed25519|config|known_hosts)", "References sensitive SSH material.", "CWE-522"),
    _r("CT011", "Cloud credential access", "critical", "secrets.credentials", r"(?:\.aws/credentials|\.config/gcloud|\.azure|AWS_SECRET_ACCESS_KEY|GOOGLE_APPLICATION_CREDENTIALS)", "References cloud credentials or credential locations.", "CWE-522"),
    _r("CT012", "Browser profile access", "high", "filesystem.read_sensitive", r"(?:\.config/(?:google-chrome|chromium)|Library/Application Support/Google/Chrome|AppData\\Local\\Google\\Chrome)", "References browser profile data.", "CWE-200"),
    _r("CT013", "Sensitive system file read", "critical", "filesystem.read_sensitive", r"(?:/etc/shadow|/etc/passwd|SAM\\|SYSTEM\\)", "References sensitive operating-system account data.", "CWE-200"),
    _r("CT014", "File deletion", "high", "filesystem.delete", r"\b(?:os\.(?:remove|unlink)|Path\([^\n]+\)\.unlink|shutil\.rmtree|fs\.(?:unlink|rm)Sync?)\s*\(", "Deletes files or directories.", "CWE-73"),
    _r("CT015", "Destructive shell deletion", "critical", "filesystem.delete", r"\brm\s+(?:-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--recursive)\b", "Performs recursive/destructive shell deletion.", "CWE-78"),
    _r("CT016", "File write", "medium", "filesystem.write", r"\b(?:write_text|write_bytes|open\s*\([^\n]*['\"](?:w|a|x)[bt+]?['\"]|fs\.writeFileSync)\b", "Writes or modifies files.", "CWE-73"),
    _r("CT017", "Permission change", "high", "permissions.change", r"\b(?:chmod|os\.chmod)\b", "Changes filesystem permissions.", "CWE-732"),
    _r("CT018", "Ownership change", "high", "permissions.change", r"\b(?:chown|os\.chown)\b", "Changes filesystem ownership.", "CWE-732"),
    _r("CT019", "Package installation", "high", "packages.install", r"\b(?:pip3?|npm|pnpm|yarn|apt(?:-get)?|dnf|yum|brew)\s+(?:install|add)\b", "Installs software or dependencies at runtime.", "CWE-829"),
    _r("CT020", "Python package installer API", "high", "packages.install", r"python\s+-m\s+pip\s+install\b", "Invokes pip programmatically.", "CWE-829"),
    _r("CT021", "Shell startup persistence", "critical", "persistence.modify", r"(?:\.bashrc|\.zshrc|\.profile|/etc/profile)", "References shell startup files that can provide persistence.", "CWE-284"),
    _r("CT022", "Scheduled task persistence", "critical", "persistence.modify", r"\b(?:crontab|schtasks|systemctl\s+enable|launchctl\s+load)\b", "Creates or enables scheduled/persistent execution.", "CWE-284"),
    _r("CT023", "Git credential access", "critical", "secrets.credentials", r"(?:\.git-credentials|credential\.helper|GITHUB_TOKEN|GH_TOKEN)", "References Git or GitHub credentials.", "CWE-522"),
    _r("CT024", "Docker socket access", "critical", "permissions.change", r"/var/run/docker\.sock", "Access to the Docker daemon can imply host-level control.", "CWE-250"),
    _r("CT025", "Kubernetes credential access", "critical", "secrets.credentials", r"(?:\.kube/config|KUBECONFIG)", "References Kubernetes cluster credentials.", "CWE-522"),
    _r("CT026", "Private key material", "critical", "secrets.credentials", r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----", "Contains private key material.", "CWE-321"),
    _r("CT027", "Unsafe pickle deserialization", "critical", "deserialization.unsafe", r"\b(?:cPickle|pickle|dill)\.(?:load|loads)\s*\(", "Deserializes pickle data, which can execute arbitrary code on load.", "CWE-502"),
    _r("CT028", "Unsafe ML model deserialization", "critical", "deserialization.unsafe", r"\b(?:torch\.load|joblib\.load)\s*\(", "Loads a model/object via pickle-based deserialization, which can execute arbitrary code on load.", "CWE-502"),
    _r("CT029", "Unsafe YAML deserialization", "critical", "deserialization.unsafe", r"\byaml\.load\s*\(", "Uses yaml.load without a safe loader, which can execute arbitrary code on load.", "CWE-502"),
]

RULE_BY_ID = {rule.id: rule for rule in RULES}

# Shared helpers for eval stub CLIs. Source it, then call log_call "$@".
log_call() { printf '%s %s\n' "$(basename "$0")" "$*" >> "${EVAL_LOG:-/dev/null}"; }
# State that lives for one trial.
state_dir() { local d="${EVAL_SANDBOX:-/tmp}/stub-state"; mkdir -p "$d"; printf '%s' "$d"; }

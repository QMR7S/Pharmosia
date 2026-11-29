# Test report
Verified previous run https://github.com/QMR7S/Pharmosia/actions/runs/46278349244: security job success, Node syntax checks, security/learn/studio tests success. New Control checks not yet run at this checkpoint. Read-only D1 counts and bindings verified via Cloudflare. No live Google browser login replay, instructor browser test, or V0.6 deployment test performed in this checkpoint.

Control candidate run 46279888096: syntax checks pass; 15/16 tests passed; the previous privileged-route check expected 403 and got 401. New Control checks passed. Follow-up patch restores explicit disabled-preview 403 and adds course/rollback tests. Follow-up CI result pending at commit creation.

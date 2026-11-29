# Next steps
1. Review and test MFA recovery/key rotation, security bootstrap constraints and actual D1 transaction/concurrency behavior. Decide designated owner identity explicitly; owner must provision independent secrets through dashboard or secure local workflow, not chat.
2. Enable only preview bootstrap in controlled ceremony, enroll TOTP and confirm fresh sign-in and step-up, then disable bootstrap and remove its proof hash. Keep production unchanged.
3. Complete user/academy/role/support management and administrative UI, review pending actual application only after owner authorizes; test instructor browser flow.
4. Complete authenticated end-to-end regression, then Control acceptance. Proceed to Pay V0.7 only after acceptance, financial/legal gates before real payments.
5. Maintain draft PR, update docs after every verified change; later test standard Wrangler asset deployment.

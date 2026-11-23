## Shell

- For every `exec_command` call, set:
    - `shell=C:\Git\bin\bash.exe`
    - `login=false`
    - `workdir=c:\path\to\project\directory`
- Run the command directly through `bash.exe`.
- Never launch Bash through PowerShell or `cmd.exe`.
- Never use nested `bash -c` wrappers or shell quoting layers.
- Write all command text using Git Bash syntax.
- Replace C:\path\to\project\directory with the actual directory....

Don't run any unit/integration tests unless I ask... only type testing is allowed.
.env.test is for `pnpm test:integration`, which starts multiple docker instances, do not use that.

.env is for general local testing

## Prisma schemas

BSO: `prisma/schema.prisma` is truth. Keep `packages/robochimp/prisma/bso_schema.prisma` synced.

RoboChimp: `packages/robochimp/prisma/robochimp_schema.prisma` is truth. Keep `prisma/robochimp.prisma` synced.


## Schema changes

- When changing schemas, check `migrateUser` and the `/minion ironman` commands; they handle complete user records and must remain compatible.

## Item icons

- All item icons must be at most 34×34 pixels, hand-drawn pixel art created directly at their final size with a Python script. Do not scale them. Revise until they look right.

## SQL scripts

- Do not modify `prisma/sql/exec.sql`.

## Event state

- Do not create new bitfields. Store Thanksgiving 2026 state in one temporary `user_stats` field.

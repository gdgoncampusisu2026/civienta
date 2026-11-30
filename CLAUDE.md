@AGENTS.md

# Claude Code notes

## Session rules
- After finishing any work, stop. List the changed files and a proposed commit message, then wait for an explicit "yes" before commit and push.
- Update the working notes below after every step.

## Working notes
Maintained by the tech lead (Serhan). Other team members do not edit this section. Cleaned up at the start of each sprint.

### Completed
- Local repo skeleton created (folders, AGENTS.md, CLAUDE.md, README, .github templates).
- Data model v1 written (`docs/data-model.md`).
- Sprint 0 task list and issue script prepared (`docs/sprint-0.md`, `scripts/`).
- Public repo decision recorded (`docs/decisions/003-public-repo.md`), linked from README and `docs/sprint-0.md`.
- CODEOWNERS set to `@serhandenizhan`.
- Initial commit `4f5cf72` pushed to `gdgoncampusisu2026/civienta` `main` (public).
- Ruleset `protect-main` active on the default branch: PR required, 1 Code Owner approval, stale approvals dismissed, conversations resolved, squash only, no deletion or force push. Admin bypass for pull requests only. Secret scanning and push protection on. Squash-only merges and auto-delete of head branches in repo settings.
- Direct push to `main` tested and rejected for the admin account.
- PR #1 (working notes) squash-merged; the bypass merge flow works.
- S0-03 done: Onuralp and Melike approved data model v1 over WhatsApp with no changes. Issue #4 closed, board card Done, status line updated in `docs/data-model.md` (PR #16 merged).
- Board `Civienta` created and linked: https://github.com/orgs/gdgoncampusisu2026/projects/1 (the "item closed -> Done" workflow did not fire earlier, but it moved #12 to Done by itself on 2026-11-25 when PR #24 closed it; check the card after each merge).
- S0-04 done (#5 closed): 14 Sprint 0 issues (#2 to #15, label `sprint-0`, `owner:<name>` labels) all assigned; everyone is in the org and in `civienta-team` with Write. Board is visible to org members only. Do not run the issue script again (it would duplicate the issues).
- S0-02 done (#3 closed): `civienta-gdg` (Spark, Firestore `(default)` in Frankfurt, production mode, web app registered), everyone added with their roles, team confirmed access.
- S0-11 done (#12 closed): Buse's PR #24 (`shared/skills.json`, 81 skills, 10 categories, `content-media` and `business` added to the suggested eight) reviewed against the issue, approved and squash-merged by Serhan (`570972d`). Non-blocking gap suggestions left for a later PR (cybersecurity, C/C++, game dev, embedded). Buse tells Onuralp (#8 seed). Category list recorded in `docs/data-model.md`.
- PR #26 merged on 2026-11-26 (87 skills, 12 categories incl. `hardware` and `game-dev`, fixed by us on Buse's branch). PR #28 merged the same day: AGENTS.md now allows small follow-ups without a new issue when Serhan says so (original issue number in the branch, `Refs #<issue>`).
- S0-07 done (#8 closed): Onuralp's PR #30 run locally on 2026-11-28 (emulators Auth + Firestore on `demo-civienta`, idempotent seed with 10 users / 15 listings / 20 notes matching `docs/data-model.md`, all fake). Approved with a comment about the broken PR description and squash-merged (`d0f559b`). `shared/departments.json` and `shared/courses.json` are sample lists for now (English labels), real lists in a later task. #9 can start.
- S0-05 done (#6 closed): Layan's PR #27 (Next.js skeleton) merged on 2026-11-28 (`5a45a0d`) after we pushed the review fixes to the branch. Still waiting for Layan's answer on the experimental `next.config.ts` flags; check Node 26 support in #7. Layan answered on 2026-11-28: the flags were added by create-next-app, not on purpose, and Layan thinks we removed them (we had not); removed in PR #33 (`Refs #6`), squash-merged on 2026-11-28. Git email fixed (not yet seen in a commit). Vercel docs list Node 26.x as supported and default, major versions only.
- S0-01 done (#2 closed on 2026-11-28 after #27 and #30 brought the README setup steps; Codex reading `AGENTS.md` was never tested). Cards #2, #6, #8 moved to Done by hand (the automation did not move them).
- Rule from Serhan (2026-11-23): commit messages and PR titles in Turkish. `AGENTS.md` updated in PR #20 (merged).
- Team guide PDFs (5 pages each, kept outside the repo, to be sent by Serhan): `~/Desktop/GDG/GDG_Istinye_GitHub_Rehberi_TR.pdf` for the team and `~/Desktop/GDG/GDG_Istinye_GitHub_Guide_EN.pdf` for Layan. They explain issues, board, branches and PRs step by step with real GitHub screenshots (Serhan's own for the Turkish one; the English one uses new dark-mode captures for the example issue #6 and PR #19 so nothing in it mentions Turkish). Both have LLM prompt boxes for the branch, work, commit and PR steps. The English guide does not say what language commit messages and PR titles use.
- PR #22 (merged 2026-11-23): AGENTS.md says English commit messages and PR titles are fine for members who do not speak Turkish.
- Guide PDF fixes (2026-11-23): the screenshots were blurry because WebKit embedded images at display size (72 ppi). Pages are now rendered at 3x and scaled down to A4, so images keep their full resolution (about 185 to 216 ppi). The LLM prompts and code blocks use highlighted placeholders (issue number, short name, commit type) instead of fixed branch names, so copy-pasting does not give every branch the same name.
- S0-10 done (#11 closed): Buse's PR #29 approved and squash-merged on 2026-11-28 (`22c9c71`), card moved to Done by hand. ADR `docs/decisions/002-embedding.md`: MiniLM with TR/EN vocabulary, ONNX int8, 384 dims, about 175 MB, Render Free (not yet tried there; measurements not re-run by us). Sprint 2 service PR: update `docs/data-model.md` (vector dimension, many vectors per document, close open questions 2 and 3), check Render memory, and build the model files once and store them instead of building on Render.

### In Progress
- PR #31 (Onuralp, #9, rules): changes requested on 2026-11-28 (non-school and unverified accounts can create/update their own profile; add `isSchoolAccount()` plus deny tests). 27/27 tests passed locally on Node 24.
- Decided on 2026-11-28: no `users.email` field (it stays in Auth). Data model and seed edited on local branch `fix/4-remove-user-email`, seed checked on the emulator, PR #32 (`Refs #4`) squash-merged on 2026-11-28. The rules in PR #31 keep rejecting `email` writes. Melike's spike (#10) should check whether Microsoft sign-in gives `email_verified: true` (unverified suspicion that it does not).
- `civienta-dev` (second Spark project for previews and tests): web app registered, Layan added as Editor (confirmed by Serhan on 2026-11-28). Both web configs (`civienta-dev`, `civienta-gdg`; console display name of the latter is `civienta`) were sent to Layan by Serhan on 2026-11-28 (API keys re-sent after showing as dots on Layan's side); Layan is starting on #7. Access for the other members not confirmed.
- Issues #6 to #15 rewritten in the two-layer format (what to do, out of scope, acceptance criteria, review). Layan's issues (#6, #7) in English, all others in Turkish with English technical terms. Issue template updated in PR #21 (merged). #11 was rewritten in full with the S0-10 decisions. Issue bodies were edited on 2026-11-23 without notifying the team.
- #10 (Melike, sign-in spike), 2026-11-28: Microsoft provider settings and redirect URI found; the Entra admin center returns 401 for the school account (not an "admin consent" screen), app not registered yet. Next: try the App registrations page by direct link, otherwise ask school IT. Official Firebase limit: email link sign-in is only 5 emails/day on Spark (verification emails 1000/day), so the issue's email-link fallback is not viable; Serhan approved the new fallback on 2026-11-28: email+password with verification, `@stu.istinye.edu.tr` only; issue #10 body updated. `docs/sprint-0.md` and `scripts/sprint-0-tasks.tsv` still mention the email link (S0-09). Checked on 2026-11-28: Serhan opened the App registrations page by direct link with a school account and got the same 401. Students cannot reach app registration, so Melike moves to the fallback; no other routes will be tried. Microsoft sign-in could be revisited if school IT registers the app (optional request). Serhan decided no screenshot evidence is needed; #10 updated so the ADR only describes the blocker.
- Review on 2026-11-30: #34 is a draft; a to-do comment was posted on it (build without env, sample env file and README step, nested `<main>`, PR template, note the sender address). School IT contact about the quarantine is on Serhan/organizer, not sent yet. #31: no new commits since the change request. #34 (Melike, #10): flow works on the Auth emulator (register, blocked before verification, `email_verified: true` after, reset accepted) and lint passes, but `npm run build` fails without Firebase env vars (`auth/invalid-api-key` on `/login`), `Closes #10` is premature, nested `<main>`; the school's Microsoft 365 quarantines the verification email (needs IT to allow the Firebase sender, affects every student).
- Mustafa delivered #13 and #14 in Figma on 2026-11-30 (desktop, mobile, empty and limit states, tokens with shadcn roles); looks to meet the criteria, waiting for Serhan's approval and Layan's look at tokens. Contrast values not re-computed; check the Figma link is view-only. Gaps for later: "Başvurularım" and incoming applications screens; UI language (wireframes Turkish, app navbar English). #15 (Batuhan) has no pages yet and its text still says email link sign-in.
- Vercel is live (preview on #34, production status success on `main`), #7 still open; production env vars not verified.
- 2026-11-30: Serhan approved #13 (closed, card Done) and the #14 tokens (comment posted; #14 stays open for Layan's review). #15 sign-in step updated to email+password screens, no email link. Serhan asked the organizer about contacting school IT, answer pending.
- Decided on 2026-11-30: the UI is bilingual (Turkish and English). Each author writes strings in their own language and the other language is added by us during PR review. Needs an i18n task and an AGENTS.md rule in its own PR. Batuhan cannot take part in this sprint; we are doing #15 in Figma: Serhan got a Figma Education membership on 2026-11-30 (needed for MCP write access per Figma docs); the connector still has to be connected.

### Org roles
- `gdgoncampusisu` is the club's account, `vmhmtemin` is the club organizer (org owner). Neither writes code.

### Decisions
- Ruleset bypass for the Repository admin role is fine (org owners also get it, they will not open PRs).
- Repo is public, so rulesets and Vercel previews work on free plans. Announced to the team and the GDG organizer through ADR 003 (and the next PDF).

### Decisions on Buse's S0-10 questions (final 2026-11-23)
PDF for Buse: `~/Desktop/GDG/GDG_Istinye_Kararlar_TR.pdf` (kept outside the repo).
- Gemini free tier with real student data: not acceptable. Unpaid quota content may be used to improve Google products and reviewed by humans, and the terms say not to send personal data (archived 2025 terms, re-check the live page). Paid terms need billing, which AGENTS.md forbids. Gemini is fine for the benchmark on synthetic data only. Leaning to a local model (e5-small or MiniLM) for production.
- Firestore Spark: 50K reads, 20K writes per day, 1 GiB, resets at midnight Pacific (about 11:00 Istanbul in winter). Expected scale is not defined anywhere: Serhan sets planning numbers. Rules `get()`/`getAfter()` and vector query index entries also count as reads. Plan: stay on Spark for the pilot, one-time queries plus client cache instead of listeners, small pages, separate dev Firebase project for previews and tests, no whole-collection client-side note search, recommendations returned as ids by the AI service. Growth ladder: trigger is daily reads above about 35K for several days, then extra optimization (data bundle, AI cache), then a free move to Supabase or Cloudflare D1, and a paid Blaze plan only as a temporary last resort (needs a card and organizer approval, AGENTS.md rule changes in its own PR). Decided: stay on Spark, no switch to D1 now (stack change, rules rewrite, limits are enforced there too).
- Vector search: decided to compute similarity in memory (cosine) in the AI service from the start, no dependency on Firestore vector search. The emulator runs `findNearest` on top-level vector fields (open bug for nested ones), but parity with production and Spark support were never verified. Embeddings stay in `embedding` as a plain number array.

### Next Steps
- PRs #18 (data model), #19 (`GEMINI.md`) and #20 (AGENTS.md: Turkish commit messages and PR titles) merged on 2026-11-23.
- Issue format (agreed with Serhan): "what to do" in natural language, usable as an AI prompt, then "out of scope", acceptance criteria as checkboxes, and "review" for Serhan. The owner follows the steps, Serhan checks the criteria. Layan's issues in English, the rest in Turkish.
- Branch names follow AGENTS.md: `feat/<issue>-short-name` or `fix/<issue>-short-name`.
- Sprint 0 order (answer to Serhan, 2026-11-23): issues are not sequential, everyone starts now. Only dependencies: #7 (Vercel) after #6 (web setup) is merged, #9 (rules) after #8 (emulator), #8 seed prefers `shared/skills.json` from #12 (temporary slugs are fine), README steps from #6 and #8 close #2. Issue numbers are S0 numbers plus one (S0-05 is #6). The note "start after #8 is merged" was added to #9 on 2026-11-23. Serhan wants everything finished today and the notes PR opened last.
- `civienta-dev` access checked on 2026-11-30 from Serhan's screenshot: Editor for Onuralp, Melike, Buse and Layan, Viewer for Mustafa and Batuhan, Owner Serhan. Write ADR 004 (quota plan) only if wanted.
- Draft Sprint 1 tasks only after Sprint 0 closes (Serhan, 2026-11-30). The kickoff calendar had Sprint 1 on 2026-11-30 to 12-13 and a finals break from 12-14. Candidates: login, profile, listing, application, apply the #14 theme (Layan), "My applications" and incoming applications wireframes, real `departments.json`/`courses.json`, i18n setup.

### Blockers
- None right now.

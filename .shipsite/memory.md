# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-29 · 修正押韵工具的三个缺陷：改词后旧结果不可再下载、迟到请求不回填、多读音不混排。 — owner's words: "沿原押韵工具修正改词后旧结果仍可下载、迟到请求回填及多读音混排。保留当前选词、键盘操作、收藏、词典许可与免费匿名本地导出，保留登录、收费状态和其他改动。" — examples, not rules: 改词后旧结果仍可下载; 迟到请求回填; 多读音混排 — why: 操作者要求在保留现有选词、键盘操作、收藏、词典许可、免费匿名本地导出、登录与收费状态等改动的前提下只修这些缺陷。 (from owner)

## Never do
_(none yet)_

## Product decisions
- 2026-12-28 · Rhyme Finder 首屏工具契约定为「群青歌本」：#1C46CE 色场 + #FFFCF3 工作台 + 结果词韵尾群青括号（近韵虚线），工具通过顶层 tool_specs「rhyme-finder」实现并满足 dataset-query 要求，不声明额外 capability_bindings。 — why: 首屏用真实结果分组证明「按发音而非拼写押韵」，且 check_design 已验证该组合；后续阶段不要在首屏上方加导语或预填示例结果。 (from run_8b19b91f-b8b-design)

## Open issues
- 2026-12-28 · 设计阶段 render_draft 因站主未开通额外 Cloudflare 浏览器小时数（owner_browser_unavailable:cloud_browser_held）无法出图，已用 self_check_draft 静态核对首屏与四状态源码。 — why: 预览环境浏览器额度受限，建站与 QA 阶段应以真实浏览器在预览域实测首屏 1440x900 与 390x844 的工具闭环。 (from run_8b19b91f-b8b-design)

## Lessons
_(none yet)_

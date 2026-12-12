# Backend research notes: assessment science → architecture (message to Seth, 2026-12-12)

Message received 2026-12-12, after the research reports and the 2026-12-11 calls. Kept verbatim for
posterity (Slack-style bold turned into Markdown headings). These ideas fed the 2026-12-12 Grant
Intelligence update: evaluator lenses, hybrid questioning, proposal refinement, independent vs assisted
evidence, transfer assessment and the multi-lens memo (`mockup/2026-12-12-grant-intelligence.html`).

---

Hey Seth, I went through your research report and our conversation from earlier, and had GPT do some
additional research, particularly around knowledge transfer, assessment methodologies and how we could
translate these into our architecture.

A few interesting findings and changes I think we should consider for the backend:

### 1. Hybrid structured-adaptive interviews

We should retain predetermined anchor questions for consistency across comparable applicants, while
dynamically generating follow-ups based on their responses, project requirements and evaluator-specific
cruxes. Structured interviews have an estimated correlation of 0.42 with job performance, although we'd
need to independently validate this in a research grantmaking context.

### 2. Knowledge transfer over conventional mastery assessment

Rather than exclusively determining where someone sits within a knowledge graph, we should assess
conceptual understanding, near transfer, far transfer and independent application. Someone with limited
theoretical knowledge could still demonstrate exceptional research reasoning. We can retain the Delta
Drills graph architecture but extend what constitutes evidence for each competency.

### 3. Proposal elicitation and dynamic assessment

Building on what you mentioned about Coefficient Giving, I think we could divide the interview into three
distinct phases:

- Independent assessment — establish baseline capabilities without substantive assistance.
- Proposal elicitation — challenge assumptions, introduce alternative explanations and provide graduated
  guidance to help refine the proposal.
- Independent transfer — introduce a novel problem to assess whether the applicant can independently
  apply what was discussed.

This allows us to distinguish existing knowledge from assisted performance and learning potential,
without conflating tutoring with assessment.

### 4. Evidence-Centered Design (ECD)

This was one of the more interesting additions GPT found. Rather than generating questions solely based
on the knowledge graph, we could structure question generation around three components: the capability
we want to establish, the evidence required to establish it, and the task most likely to elicit that
evidence.

This could also address our discussion about weighting empirical evidence. Different claims require
different forms of evidence, so the evaluation rubric should be question-specific rather than universal.

### 5. Evaluator paradigms and crux-driven questioning

Based on your findings about individual versus consensus fidelity, I think we should implement
configurable evaluator lenses, informed by historical decisions, rationales, priorities and precedents,
rather than attempting to replicate an evaluator's personality.

The next-question selection mechanism could consider project relevance, competency uncertainty, expected
information gain and how significantly resolving a particular crux could influence the evaluator's
decision.

### 6. Bayesian Knowledge Tracing

We could use BKT as inspiration for updating our beliefs about individual competencies, but standard BKT
might be too restrictive for open-ended research interviews. We'd need to account for partial
understanding, contradictory evidence, transferability and the amount of assistance provided.

### Some papers particularly relevant to the backend

- Evidence-Centered Design — assessment architecture and question generation: https://doi.org/10.1111/j.1745-3992.2006.00075.x
- How People Learn — knowledge transfer: https://www.nationalacademies.org/read/9853/chapter/6
- Dynamic Assessment — graduated prompting and learning potential: https://pmc.ncbi.nlm.nih.gov/articles/PMC3575109/
- Sackett et al. — predictive validity of structured interviews: https://doi.org/10.1037/apl0000994
- Bayesian Knowledge Tracing: https://link.springer.com/article/10.1007/s10758-025-09829-7
- PersonaJudge — evaluator-specific judgment: https://arxiv.org/abs/2607.05742
- Behavioral History Outperforms Descriptions of the Person: https://arxiv.org/abs/2610.03998

I'm incorporating these changes into the existing frontend mockup, particularly the evaluator
configuration, hybrid questioning mechanism, proposal refinement, independent versus assisted evidence
tracking, transfer assessment and multi-lens evaluator memo.

I think what we're ultimately building is less of a conventional diagnostic assessment or an autograntor
and more of an adaptive evidence-acquisition system that investigates the applicant, their proposal and
the uncertainties relevant to the evaluator.

For validation, we should also distinguish agreement with historical funding decisions from actual
predictive validity concerning research outcomes. The latter is ultimately what we care about.

Let me know what you think and which of these mechanisms you think we can realistically incorporate into
the backend for the hackathon.

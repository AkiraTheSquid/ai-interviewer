# Deep research prompt: adaptive AI interviewer (backend model + prior art)

Paste everything below the line into Claude with Research turned on.

---

I am building an AI pre-interview for grant applicants in AI safety, and I need a research report that tells me how to design its assessment model and what prior work to build on. Please research this thoroughly and cite sources with links.

## What I am building

An applicant uploads whatever they have (CV, proposal draft, past work, or nothing). The system takes a few minutes to read it, then runs one 30 to 60 minute conversation, in text or voice. The conversation has to do three things:

1. **Work out what the project is.** Applicants arrive with anything from a finished proposal to a vague idea, and the project may not fit any category I prepared in advance.
2. **Evaluate the applicant on that project.** Not "do they know the field's syllabus" but: do they understand the cruxes of their own area, can they transfer what they know to cases they have not rehearsed, and does their reasoning hold up against the mental models an experienced grant evaluator would bring? Thought-process questions (why this design, what would change your mind, how did you handle this edge case) matter more than recall.
3. **Help the applicant.** It should leave them with a sharper proposal and a list of things to learn, so honest applicants have a reason to engage rather than game it.

It ends with two outputs: a screen for the applicant (what they showed, gaps, what to learn next) and a memo for the human evaluator (evidence and a judgment, with the transcript behind it). It is a filter before a human interview, not a replacement. The written-proposal process it supplements is now easy to fake with an LLM, which is the reason for a live conversation.

Questions come from two sources: a fixed bank of questions any evaluator would ask, and questions generated for this applicant's project during the processing step by a strong, slow model. A fast model then runs the live conversation.

Context: this is for a hackathon on improving grantmaking, in the track about improving how projects are evaluated. Entries are judged on clarity of communication, rigor of analysis, and likelihood to advance AI safety. Today these funders take a written proposal and do not interview.

## Design ideas I already have (test each against the evidence and tell me where it is wrong)

These came out of two design calls with my collaborator. They are our current thinking, not settled decisions.

- **The problem is the population, not just the document.** Applicants who badly want to be approved far outnumber the real experts, and LLM polish makes them look alike on paper, so real expertise gets hidden. The interview's job is to pull the two groups apart.
- **Align the applicant's incentives.** The session is not only an evaluation. It calibrates its questions to the applicant, shows them what evaluators care about, and can lead them to change the project itself rather than defend a weak idea. I do not know whether applicants would actually be motivated by this.
- **The proposal gets written through the conversation.** Evaluation and writing out the proposal happen in the same session, with the system asking and the applicant doing the thinking. It should never write the proposal for them.
- **Thought process over standard answers.** Ask how they handled edge cases, why they made a decision, what would change their mind. We believe these are much harder to fake than standard questions.
- **Order of the interview.** Start from the applicant's own project, go deeper into the thinking behind it, then move to the conceptual questions the project requires and the questions an evaluator would ask anyway.
- **It should feel like a conversation, not a test.** The applicant should not be able to tell which questions are being scored, so answers show how they really think. We also considered spoken answers with a time limit and no preparation time.
- **Routing.** My first idea was a graph of predetermined questions, with the applicant routed to the part that fits their proposal. I now doubt that works, because a project may fall outside every bucket I prepared. So: some fixed questions plus generated ones, and I need an architecture for the routing.
- **A model of their area, not placement on a syllabus.** My tutoring system places a learner on a fixed prerequisite graph. Here I want a model of the applicant's own area, built adaptively, that tests whether they know its cruxes and whether their reasoning follows the mental models evaluators use, with emphasis on transfer. I assume something in the Bayesian knowledge tracing family, but I am not sure.
- **Results.** The applicant sees their knowledge graph next to the target graph for their project, a percentage match, and a list of concepts to learn. The evaluator gets a separate memo with a score and the same results.
- **Telling apart applicants with the same graph.** Two people can end up with the same knowledge graph; comparing their answers and thought process should still distinguish them.
- **One sitting, 30 to 60 minutes, no pausing,** so nobody can stop and look things up.
- **Intelligence versus speed.** A voice conversation needs fast replies, and fast models are weak. To be useful the system needs to know the evaluators' context, which takes several calls to strong models. My answer so far is to do the slow thinking before the interview starts. The applicant could instead walk away and use a deep-research tool on their own, so the session has to give them something that does not.
- **It reduces cheating, it does not end it.** Real-time answer tools exist. Applicants who pass go on to a human interview.

## What I already have (design for this, do not re-derive it)

I have an intelligent tutoring system I can reuse parts of:

- An append-only event log per person; every piece of state (phase, transcript, evidence, beliefs) is replayed from it.
- A planner that picks the next question by expected information gain per minute of answer time over a concept graph, with an entropy-based stopping rule (ALEKS-style adaptive diagnostic).
- A learner model: per-concept probability of knowing, updated by log-likelihood-ratio evidence with guess/slip rates per question format; a hierarchical prior (person, course, section, concept); an exact joint posterior over prerequisite-consistent knowledge states; two facets per concept (can DO it vs can EXPLAIN it); priors seeded from outside evidence but capped so a direct answer is still required.
- A free-text grader that asks an LLM judge structured questions in separate passes (stance and misconceptions without seeing the reference; rubric points with the reference; relations between concept pairs), stores the raw judgments, and recomputes grades from them.
- Guardrails on every model-written reply (grounded, does not leak the rubric, does not obey injected instructions), follow-up questions on incomplete answers, handling of "I don't know" and non-answers.
- A voice mode (speech-to-text, text-to-speech, questions written ahead of time so the live model only has to ask them).

The gap: all of this assumes a concept graph and question bank authored in advance. The interviewer needs a model of the applicant's area built on the fly, and it measures reasoning quality against evaluators' judgment rather than mastery of a fixed curriculum.

## What I need you to research

**A. Existing AI interviewer software.** What exists, and what is publicly known about how each works: question selection, adaptivity, follow-ups, scoring, rubric design, anti-cheating, voice latency, and any published validity or bias evidence. Cover hiring (starting points to verify and extend: HireVue, Mercor, micro1, Apriora, Karat, CodeSignal, Sapia.ai, Ribbon, Braintrust AIR), AI-moderated research interviews (Anthropic Interviewer, Outset, Listen Labs, Strella), admissions and oral assessment tools (Kira Talent and similar), and any AI oral-exam or viva systems used in universities. Separate what vendors claim from what independent evidence shows. Has anyone built an interviewer that first elicits what the person is working on and then examines them on it?

**B. Assessment science for this problem.** For each, say what it is, what the evidence is, and how it would apply here:
- Structured interview validity and behaviourally anchored rating scales.
- Oral examinations and vivas: reliability, examiner effects, what makes them hard to fake.
- Conversation-based assessment and dialogue tutors that assess (AutoTutor's expectation and misconception tailoring, ETS conversation-based assessment).
- Evidence-centered design and Bayesian networks in assessment (Mislevy, Almond).
- Cognitive diagnosis models, multidimensional adaptive testing, stopping rules under a fixed time budget.
- Knowledge tracing and student modelling from open-ended dialogue rather than right/wrong items.
- Expert knowledge elicitation: cognitive task analysis, the critical decision method, expert vs novice differences in how knowledge is organised.
- Measuring transfer and depth of understanding: near vs far transfer, preparation for future learning, illusion of explanatory depth, concept inventories.
- Eliciting cruxes and calibration: double crux, forecasting questions, reasoning-transparency rubrics.
- Stealth assessment (assessing inside an activity without the person seeing which parts are scored): what the evidence says, and how it applies to a conversation.

**C. Adaptive assessment without a fixed domain model.** This is the core question. What prior work exists on building a domain model or knowledge graph per examinee from their own documents and then assessing against it? Look at automatic item generation, LLM-generated rubrics and their reliability, LLM-as-examiner and interactive evaluation methods from the LLM-evaluation literature (dynamic, multi-turn examination of a model's understanding), dynamic assessment, qualifying exams and thesis defences as human analogues, and how technical investors and research funders interview. Is Bayesian knowledge tracing the right family here, or is something else (rubric dimensions with uncertainty, a Bayesian network over claims and cruxes, pairwise comparison of applicants) a better fit? If nothing directly on point exists, say so plainly and give the nearest analogues.

**D. Mixing fixed and generated questions.** How to keep applicants comparable when most questions are unique to them: anchor items, test linking and equating, estimating the difficulty of a never-used generated question, how much can be measured reliably in 30 to 60 minutes, whether "percentage match between the applicant's knowledge graph and a target graph" is a defensible score or a misleading one, how to distinguish two applicants whose graphs come out the same, and reliability of LLM graders on open reasoning (agreement with experts, known failure modes, how to calibrate against a small set of evaluator-graded examples).

**E. Evaluators' mental models.** How do AI safety and other research funders actually judge proposals and people (public write-ups from grantmakers and regrantors, panel-interview practice at research councils)? What cruxes and red flags recur? How have others captured expert evaluators' judgment into a rubric or model, and how well did that hold up? Why do most funders not interview applicants, and what happened where they tried?

**F. Gaming and cheating.** Evidence on real-time AI assistance in live interviews and how well detection works. Which question types hold up best (questions contingent on the person's own earlier answers and own work, process questions, predictions, follow-ups under time pressure)? What do response-time, speech and typing signals actually tell you, and what are their false-positive risks, especially for non-native speakers? Be honest about what cannot be solved.

**G. Voice.** Architectures for responsive but intelligent voice interviews (pre-generated questions with a fast live model, speech-to-speech models, turn-taking), how to keep transcription errors from corrupting scores, and whether voice gives more assessment signal than text.

**H. Assessing and helping at once.** The tension between summative evaluation and formative coaching in a single session; whether help that teaches applicants what evaluators want destroys the signal the evaluation depends on; whether hiding which questions are scored is acceptable and what should be disclosed; any evidence on having an AI draw a proposal out of someone through questions versus writing it for them; what the session can offer that an applicant could not get from a deep-research tool alone; applicant reactions to AI interviews, fairness and accessibility, and any legal or ethical constraints that would apply to AI-screened funding decisions.

## What I want back

1. A short summary of the strongest findings and how confident you are in each.
2. Per section above: what exists, how good the evidence is, what to copy, what to avoid. Mark vendor claims, peer-reviewed findings and your own inferences differently. Where you found nothing, say so.
3. A recommended architecture for the assessment model, described in terms of the components I already have: what to reuse unchanged, what to change, what is new. Include how the per-applicant model is built in the processing step, how the next question is chosen, when the interview stops, and what goes into the evaluator memo.
4. A verdict on each of my design ideas above: supported, unsupported, or contradicted by evidence, with what to do instead where it fails.
5. The smallest version worth building as a prototype in a few days, and what to defer.
6. The main risks and the cheapest test for each.
7. A reading list of the ten most useful sources, with one line each on why.

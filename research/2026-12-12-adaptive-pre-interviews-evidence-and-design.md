# An Adaptive AI Pre-Interview for AI-Safety Grant Applicants: What the Evidence Supports, What to Build On, and How to Design the Assessment Model

The evidence supports building this. A live, structured AI conversation that makes applicants defend the specific choices in their own project collects more decision-relevant information than a written form, and it is much harder to fake than an essay. The evidence does not support two parts of your current plan: treating the result as knowledge tracing against a target graph, and reporting a "percentage match". Score the conversation against a small fixed set of evaluator-anchored reasoning dimensions. Use a per-applicant claim graph to choose questions, not to produce the score. The interview's most valuable output for an Autograntor-style pipeline is the set of applicant-only facts and the evidence on team quality that the pipeline says it lacks.

## TL;DR

- **The strongest evidence is for structured, AI-run information gathering with humans still deciding.** In a natural field experiment covering 70,884 applications for entry-level customer-service jobs in the Philippines (Jabarian & Henkel), AI voice interviewers raised job offers by 12% and retention by 16–18% compared with human interviewers, by running the protocol more consistently. Structured human interviews predict job performance at about .42, against .19 for unstructured ones (Sackett et al. 2022).\[1\] An NYU Stern system that holds oral exams on students' own projects ran for under $1 per exam (Ipeirotis & Rizakos). Confidence: high that structure plus AI administration works for collecting information. Confidence is low that any AI-generated *score* of expertise is valid, because nobody has validated one.
- **Nothing I found builds a domain model per examinee from their own documents and then assesses them against it with measured validity. Your core design question is open.** The nearest analogues are: AutoTutor's expectation-and-misconception dialogue (learning gains of about 0.8 SD over controls reading static materials for the same time, per Nye, Graesser & Hu 2014), evidence-centred design with Bayesian networks (as used in stealth assessment), Klein's Critical Decision Method for drawing out expert reasoning, and personalized AI orals such as NYU's Viva. Use these, not Bayesian knowledge tracing: BKT models learning over repeated practice on fixed skills, which is not what happens in a one-off interview.
- **Of your design ideas, five are supported, four need changing and two are contradicted.** Supported: thought-process over recall, starting from the applicant's own project, slow reasoning before the call, fixed plus generated questions, and "reduces cheating, doesn't end it". Contradicted: a predetermined routing graph, and a percentage-match score. Needs changing: hiding which questions are scored, timed no-preparation voice answers, coaching mixed into the scored segments, and BKT as the model family. Austin Chen's conversation-as-application idea is supported for information quality, with mixed evidence on whether people prefer it. Its biggest pay-off is answering the Autograntor's "open questions for the applicant".

## Key Findings (with confidence)

1. **AI-run structured interviews collect better information than human-run ones, when humans still decide.** [Working paper, large field experiment; high confidence in direction.] Jabarian & Henkel randomized 70,884 applications for 48 entry-level customer-service job postings in the Philippines between human recruiters and AI voice agents, with human recruiters making every hiring decision. Offers were 9.73% (3,904 of 40,103) in the AI arm against 8.70% (1,179 of 13,557) in the human arm, job starts rose 18%, and retention rose 16–18%. AI interviews covered more hiring-relevant topics (6.8 against 5.5).\[2\] The authors call the mechanism "controlled variance": the AI follows the protocol more consistently while still adapting to each applicant.\[3\] Recruiters had predicted the opposite.\[4\] When given a choice, 78% of applicants chose the AI interviewer, though those who did scored lower on standardized tests.\[2\] Caveats: the setting is high-volume, low-skill hiring, not expert evaluation. The 2,290-applicant figure that appears in the metadata of the author's web page conflicts with the paper's 70,884 applications; the paper's figure is the one to cite.
2. **Defending your own work live is the right test now that written work can be faked.** [Field report; moderate confidence.] NYU Stern's Viva began because students "submitted polished project analyses, but when asked in class to defend a single choice from their own work, many could not".\[5\] That is your premise almost word for word. Across two cohorts (36 and 37 students), a voice agent ran personalized orals of about 25 minutes, and a panel of three models graded them for under $1 per exam.\[5\]\[6\] Two-thirds or more of students said it tested real understanding (70% and 66%), but most found it more stressful (83% and 63%), and only 13–25% preferred it to a written exam.\[6\]
3. **Structure is where interview validity comes from.** [Peer-reviewed meta-analysis; high confidence.] Sackett, Zhang, Berry & Lievens (2022) put structured interviews at .42 operational validity, the highest of the common selection methods, against .19 for unstructured interviews. The spread is wide: the lower 80% credibility value is .18.\[7\] An AI that improvises freely throws away the property that makes interviews work.
4. **Funders' own written review is unreliable, and interviews change outcomes without clearly improving them.** [Peer-reviewed; moderate confidence.] In an NIH mock study section, 43 reviewers rating 25 R01 applications showed essentially no agreement (Pier et al. 2018, PNAS).\[8\] In a Dutch NWO early-career scheme, panel rankings before and after interviews correlated only moderately (Kendall's τ ≈ .52), and interviews changed who was funded.\[9\]\[10\] But predictive validity at the top of the applicant pool was low to absent (van den Besselaar & Sandström 2015).\[11\]\[12\] Interviews add information, and they also add noise. Structure is what separates the two.
5. **LLM graders are reliable without being valid unless you calibrate them.** [Peer-reviewed and preprints; high confidence.] GPT-4-class judges agree with human preferences more than 80% of the time, about as often as humans agree with each other (MT-Bench).\[13\] But a June 2026 audit of 21 judges and about 541,000 judgments (Norman, Rivera & Hughes, "Reliability without Validity", arXiv 2606.19544) found test–retest reliability above 0.95 alongside position bias above 0.10 in two production-deployed judges, Qwen 3 8B and Gemini 2.5 Flash. Pakull et al.'s audit of six open-weight judges on German clinical text (npj Digital Medicine, November 2026) found that LLM judges diverged from experts most where experts were unanimous, and that they preferred model-written text to human-written text. In your setting, that last bias favours exactly the applicants who are reading out LLM answers.
6. **Real-time AI help during interviews is common.** [Vendor data; low-to-moderate confidence in the levels, high confidence that the problem is real.] Fabric, a vendor of interview-screening tools, reports flagging 38.5% of 19,368 interviews (July 2025–January 2026) for AI-assisted cheating, with 61% of flagged candidates still scoring above the pass threshold.\[14\] These are vendor numbers built on the vendor's own detector, so they are not independent.
7. **Conversational intake improves answer richness, with mixed effects on how people feel about it.** [Peer-reviewed; moderate confidence.] In Xiao et al.'s 2020 study (ACM TOCHI) of 582 completed surveys, 282 run by a Juji chatbot and 300 on Qualtrics, the chatbot collected 39% more information and 12% more relevant responses, with answers averaging 90 words against 64. A longitudinal comparison found no advantage for chatbots, and web surveys were rated more enjoyable and useful (Zarouali et al. 2023).\[15\]\[16\] Barari et al.'s 2026 experiment with 1,800 respondents (Survey Research Methods) found that probing chatbots drew more detailed and informative answers at a slight cost to respondent experience.

## A. Existing AI Interviewer Software

### A1. Research-grade and open-source systems (the ones you can build on)

| System | What it does | How it works (questions, adaptivity, scoring) | Maturity / licence | Build on it? |
|---|---|---|---|---|
| **friedrichgeiecke/interviews** (Geiecke & Jaravel, accepted at *Review of Economic Studies*) | AI-led qualitative research interviews, text or voice | A single LLM agent with a sociology-informed interview guide, built for low latency. Benchmarked against trained sociologists across five large studies and many models. Includes notebooks for AI-assisted transcript analysis.\[17\]\[18\]\[19\] | Peer-reviewed. Maintained Streamlit app. **PolyForm Noncommercial licence.** Replication package on Zenodo. A community fork (Colleensdan/ai_interview) adds pseudonymisation that strips names before transcripts touch disk, plus Qualtrics ID handoff.\[17\]\[20\]\[21\] | Yes, as the conversation shell and as a validated interview-guide pattern. Check the licence before any funder deploys it commercially. |
| **Viva (NYU Stern, Ipeirotis & Rizakos)** | Personalized oral exam on the student's own project, graded afterwards | Voice agent on ElevenLabs Conversational AI. Personalized questions with follow-ups. Graded by a three-model panel (Claude, Gemini, GPT) whose members score independently, read each other's scores and revise.\[5\]\[22\] | Two cohorts. Prompts for the agent and grading panel are published. Field report, not a controlled study.\[6\]\[22\] | Yes. This is the closest existing design to yours. Copy its engineering lessons. |
| **DeepInterview → OpenInterview** (Apache-2.0) | Voice mock interviewer: upload CV plus job description, interview, scored report, then a coach | Heavy reasoning before the call (reads the CV and job description, researches the company, builds an adaptive question plan in about 2 minutes). Then a lean cascaded VAD→STT→LLM→TTS loop on LiveKit with barge-in, semantic end-of-turn detection and adaptive follow-ups. Strong models score afterwards and route the user to a study coach.\[23\]\[24\] | The upstream calls itself an "early open build" and is now inactive. The community fork OpenInterview reached v0.3.0 (2 August 2026) with a fully local path (Ollama, Whisper, Kokoro).\[23\]\[25\] | Yes, for the voice stack and the prepare-before / score-after split, which is already your plan. |
| **AI-Interview-Coach** (Apache-2.0) | A rebrand of the same DeepInterview architecture | Same pipeline | Early | Only as a second reference |
| **gangireddymayur/mock-interviewer** | Local voice mock interviews | The interview is a LangGraph state machine. 20 question types, configurable follow-ups and time per answer. Kokoro TTS and local Whisper.\[26\] | Hobby project. Tested on recorded audio only.\[26\] | A readable example of a state-machine interview |
| **dwain-barnes/interview-room** | Voice interview simulator | Hugging Face speech-to-speech pipeline (VAD, STT, LLM, TTS) with LM Studio. Optional avatar.\[27\] | Hobby project | Reference for a fully local speech-to-speech stack |
| **IslamCabarli/InterviewPilot-AI** | Self-hosted technical mock interviews | Ollama (llama3.1:8b), Whisper, Piper TTS. LLM-written report.\[28\] | Hobby project | Low value |
| **sundarshankar/deskmock** | Local-first CLI mock interviewer | On-device dictation, any OpenAI-compatible LLM\[29\] | Hobby project | Low value |
| **ekids9702122935/ai_interview_trainer** (MIT) | Multi-stage mock interview loops | Cloud LLMs and browser speech APIs\[30\] | Hobby project | Low value |
| **benthamite/autograntor** | Mirror of Scott Alexander's Autograntor files, set up as a Claude Code skill\[31\] | The milestones, PERCYs, Common Law and adversarial-estimate skill\[31\] | Mirror of the original release | Yes. This is the downstream consumer for your memo. |
| **Anthropic Interviewer** (dataset on Hugging Face, no code) | Claude-run qualitative interviews (1,250 professionals)\[32\] | Three phases: planning with a human researcher, 10–15 minute adaptive interviews, then AI-assisted analysis with humans in the loop\[33\]\[34\] | Released transcripts only | Use the transcripts to test your grader on real interview text. There is no code to reuse. |

None of the open-source mock interviewers has published validity evidence, and nearly all score candidates with one LLM prompt. Treat them as plumbing, not as assessment models. [Inference from the repository READMEs.]

### A2. Commercial systems

- **HireVue.** [Secondary sources; moderate confidence.] HireVue stopped using facial-expression analysis (it stopped in March 2020 and announced the change in January 2021) after an EPIC complaint to the FTC and an ORCAA audit. Critics say that audit was narrow and that HireVue's description of it was misleading.\[35\]\[36\]\[37\]\[38\]\[39\]\[40\]\[41\]\[42\]\[43\] HireVue now says it scores the transcript of what candidates say against job competencies, not their face or tone of voice.\[40\]\[43\] Secondary sources report that it launched a two-way voice "AI Interviewer" in June 2026.\[44\] The lesson: the biggest vendor gave up non-verbal signals because they added little and created legal risk. Score content.
- **Mercor, micro1, Apriora, Karat, CodeSignal, Sapia.ai, Ribbon, Braintrust AIR, Outset, Listen Labs, Strella, Kira Talent.** I did not verify how any of these work in this research pass. I found no independent validity or bias studies of them, only vendor marketing and blog posts. Treat everything they publish as unverified vendor claims, and ask each for its technical documentation, adverse-impact data and any criterion-validity study before relying on it. [Gap, stated plainly.]

### A3. Has anyone built "elicit what you're working on, then examine you on it"?

Partly. Viva examines students on their own submitted project. DeepInterview builds a question plan from a CV and job description. Neither builds an explicit model of the examinee's domain, and neither validates scores against outside expert judgement. I found no system that does this for research or grant proposals. [Stated gap.]

## B. Assessment Science, Mapped to This Problem

**Structured interviews and behaviourally anchored rating scales (BARS).** [Peer-reviewed.] Validity comes from asking the same job-relevant questions of everyone, rating each answer against anchored examples, and combining ratings mechanically: .42 against .19 for unstructured interviews (Sackett et al. 2022). *Apply:* write BARS for each scored dimension, with three to five anchors showing what a weak, adequate and strong answer looks like, ideally drawn from real evaluator-graded transcripts. Have the LLM rate against the anchors, not give holistic impressions.

**Oral exams and vivas.** [Field reports and peer-reviewed literature cited by Viva.] Orals keep the link between "did the work" and "can defend it" that written work has lost.\[5\] Their known weaknesses are examiner effects and cost, which the Viva paper addresses with a fixed protocol and a multi-model grading panel. *Copy* Viva's lessons:
- Split the system into single-purpose modules.\[5\]
- Enforce behaviour in code, not prompts.\[5\]
- Keep randomization out of the model.\[5\]
- Grade with a panel of models that can disagree.\[5\]
- Treat voice as a design variable in its own right.\[5\]

*Avoid:* stacked multi-part questions, which hurt clarity in Viva's first cohort (only 33% found the questions clear, rising to 78% after fixes), and a harsh synthetic voice.\[5\]\[6\]

**Conversation-based assessment and dialogue tutors.** [Peer-reviewed.] AutoTutor's expectation-and-misconception-tailored (EMT) dialogue attaches to each main question a list of *expectations* (parts of a good answer) and *misconceptions*. It then uses pumps, hints and prompts until each expectation is covered or clearly missing.\[45\]\[46\] Learning gains average about 0.8 SD above controls who read static materials for the same amount of time, and are larger for deep learning than for shallow learning (Nye, Graesser & Hu 2014). AutoTutor has also been tested as a conversation-based *assessment* tool for reading comprehension.\[47\] *Apply:* this is the scheme for generating questions in your processing step. For each claim in the proposal, the strong model writes the expectations an experienced evaluator would hold (cruxes, failure modes, alternatives, evidence) and the likely misconceptions. The live model then needs only to pick the next hint or prompt, not invent one. ETS's conversation-based assessment work follows the same tradition, but I did not review it in this pass.

**Evidence-centred design (ECD) and Bayesian networks.** [Peer-reviewed.] ECD (Mislevy, Steinberg & Almond) separates three models:\[48\]\[49\]
- a *competency model* (what you claim about the person),
- an *evidence model* (which observations count, and how they update beliefs),
- a *task model* (which situations produce those observations).

Stealth assessments built this way put rubric-scored evidence into Bayesian networks. They have shown convergent validity against external measures, for example r = .74 with MicroDYN for problem solving, from a small sample.\[50\]\[51\] *Apply:* ECD is the right framework for you. The competency model is fixed across applicants. The task model, meaning the questions, is generated per applicant. The evidence model links the two through rubric judgements, which your grader already produces.

**Cognitive diagnosis, multidimensional adaptive testing and stopping rules.** [Inference from standard psychometrics; not researched in depth here.] These models assume calibrated items with known parameters. Generated questions have none, so formal multidimensional adaptive testing doesn't apply directly. Keep the logic of choosing questions by expected information gain per minute. Treat difficulty and discrimination as uncertain priors set by the strong model, and stop when the posterior on each dimension is narrow enough or the time runs out.

**Knowledge tracing from open dialogue.** [Inference.] BKT and its descendants model a learner's chance of knowing a fixed skill across many practice attempts, with learning in between. A grant interview is a single sitting where you hope no learning happens on the scored items, about a skill set specific to each applicant. Your log-likelihood-ratio evidence updates and guess/slip parameters carry over well. The BKT transition model does not.

**Expert knowledge elicitation.** [Peer-reviewed.] Klein's Critical Decision Method (Klein, Calderwood & MacGregor 1989) is a retrospective interview that applies cognitive probes to real non-routine incidents.\[52\]\[53\]\[54\] It asks what cues the person noticed, what their goals were, what options they considered, what knowledge they used, what a novice would have missed, and "what if" variations. Practitioners note that the reasons for a choice often show most clearly in the options that were rejected.\[54\]\[55\] *Apply:* this is the best-validated source of "thought-process questions". Ask about a real hard decision in the applicant's project ("tell me about a point where the project could have gone another way"), then run the probes. Experts' answers contain specific cues and rejected alternatives. Novices' answers contain generic justifications.

**Transfer and depth of understanding.** [Peer-reviewed.] Bransford & Schwartz (1999) reframed transfer as *preparation for future learning*.\[56\]\[57\] Their "double transfer" design (Schwartz & Martin 2004) gives a learning resource in the middle of the test and then a target problem, and it picked up understanding that standard transfer tests missed.\[58\]\[59\] The illusion of explanatory depth (Rozenblit & Keil 2002) shows that people overrate their grasp of causal mechanisms until they have to explain them step by step, while their confidence about facts and procedures is roughly accurate.\[60\]\[61\]\[62\] *Apply:*
- Asking for causal explanations of the applicant's own theory of change is diagnostic. Asking for facts is not.
- Use a short **in-interview resource probe**: show a short unfamiliar paper abstract or counter-argument, ask how it bears on their project, and score the quality of the update. Under the preparation-for-future-learning view, that is far transfer, and it is the hardest thing to rehearse.
- A bonus: the illusion of explanatory depth means the act of explaining also helps honest applicants see their own gaps.

**Cruxes and calibration.** [Inference; no validation literature found.] Double-crux-style probes ("what observation would make you drop this approach?"), forecasting questions about their own project with probabilities, and checks for reasoning transparency are natural for this community. I found no study of their validity as assessment items. Score them as evidence of calibration and updating, then check later whether the forecasts came true. That builds your own validation data for free.

**Stealth assessment.** [Peer-reviewed.] It works in games when ECD is followed. But the disguise in those studies hides *which actions are scored* inside an activity everyone knows is educational. *Apply:* tell applicants the whole conversation is assessed and name the dimensions. Don't tell them which turns carry the most weight. That keeps most of the benefit without deceiving anyone (see H).

## C. Adaptive Assessment Without a Fixed Domain Model

**Direct prior work: none found.** I found no published system that builds a domain model from an examinee's own documents and assesses them against it with validation. The nearest analogues:

1. **Viva** builds questions from the student's own project, but on a fixed course rubric.
2. **AutoTutor's EMT** gives each question expectations and misconceptions, but they are written by hand for a fixed curriculum. Your processing step can generate them per applicant, which is an untested but natural extension. An LLM-based variant, ExpectAdapt, already uses in-context learning to find conceptual gaps in place of hand-written scripts, in a teachable-agent setting.\[63\]
3. **ECD with a fixed competency model and generated tasks.** I recommend this architecture.
4. **Human analogues:**
   - *Thesis defences and qualifying exams* examine the candidate on their own work, against a field's implicit expectations.
   - *Research-council interviews* change panel rankings a lot (Dutch NWO, τ ≈ .52 before and after).\[10\]
   - *Coefficient Giving's technical grantmakers* say they "don't just evaluate proposals; we elicit them". Their time goes into steering applicants toward better-targeted proposals, which supports the help-the-applicant part of your design.\[64\]
5. **Pairwise comparison.** Nuño Sempere's utility-function-extractor experiment had six EA researchers each spend 1–2 hours making pairwise judgements of research value. Their views differed by orders of magnitude, and individuals were internally inconsistent (A/B times B/C did not equal A/C).\[65\]\[66\] Pairwise comparison is a good way to get *evaluators* to rank memos. It is a poor way to produce absolute value scores.

**Which model family?** Use a **Bayesian network over a small fixed set of reasoning dimensions** (the ECD competency model). Feed it evidence linked to **per-applicant claim and crux nodes** (the generated task model). Then hand ranking across applicants to **evaluators' pairwise comparisons of memos**. BKT is the wrong family: it has no fixed skill to trace and no repeated practice. A pure per-applicant knowledge graph can't be compared across applicants. [Inference, grounded in ECD practice.]

## D. Mixing Fixed and Generated Questions

- **Anchor items.** Give every applicant the same 5–8 fixed questions on the same dimensions: theory of change, key crux, what would change your mind, biggest risk, counterfactual impact, team and track-record facts, and one standard transfer probe. Ask them in the same phase of the interview. These carry comparability across applicants; the generated questions carry depth. This is the structured-interview logic from Sackett et al. [Inference from validity evidence.]
- **Difficulty of never-used generated questions.** You can't estimate it empirically before use. Have the strong model predict difficulty and diagnosticity as a prior with wide uncertainty. Log every question, answer and judgement in your event log. After 50–100 interviews, fit a simple model linking predicted to observed difficulty. [Inference.] Formal test equating needs common items or common people, and the anchor items give you that.
- **How much 30–60 minutes can measure.** Expect usefully narrow posteriors on 4–6 dimensions at most, each needing 3–5 independent pieces of evidence. Viva's 25-minute orals produced gradeable results on a handful of rubric dimensions, and they also exposed specific weaknesses: students averaged 1.94/4 on "Experimentation" against 3.39/4 on "Problem Framing".\[22\] [Field report plus inference.]
- **"Percentage match to a target graph" is misleading. Drop it.** The target graph is written by the same model family without validation. The percentage suggests precision you don't have. Publishing it invites people to game it. And it measures coverage of concepts, not quality of reasoning, while the Dutch and NIH evidence shows the hard question is telling good from excellent. Show a profile instead: dimension ratings with uncertainty bands, plus the specific claims defended or not defended, each with a transcript quote. [Inference.]
- **Telling apart applicants with the same graph.** This is the main argument for dimension scoring: two applicants who cover the same concepts differ in the specificity of their cues, the alternatives they rejected, calibration, consistency with their earlier answers, and how they update when shown new evidence. Evaluators can then compare memos pairwise. [Inference from the Critical Decision Method and ECD.]
- **LLM grader reliability.** [Peer-reviewed and preprints.] Agreement with humans is high on average and uneven by task. The June 2026 "Reliability without Validity" audit (Norman, Rivera & Hughes) found test–retest reliability above 0.95 alongside position bias above 0.10 in two production judges. Rubric-based grading with a fixed rubric reaches agreement comparable to human panels in exam settings (the preprint "Grading Needs a Rubric, Not Intelligence" argues that applying a rubric does not need a frontier model).\[67\] Known failure modes: position bias, length bias, a confident style rewarded over correct content, preference for model-written text, and rubric leakage.\[68\]\[69\]\[70\]\[71\] *Calibrate:* have 2 evaluators grade 20–30 transcripts on the BARS. Report agreement by dimension. Revise anchors where humans and the model disagree. Swap answer order in any pairwise judging. Keep your separate-pass design (stance graded without the reference). Add a multi-model panel as Viva does.

## E. Evaluators' Mental Models

**What AI-safety funders say they judge.** [Public write-ups, collected by the subagent.]
- **LTFF.** The lead fund manager scores each application from −5 to +5, and the scale is only precise near the funding bar.\[72\] A manager says no functional fund has "formalized grantmaking criteria".\[73\] Red flags named in the 2023 AMA:
  - "red/yellow flags in the applicant",\[74\]
  - leadership with a higher-than-baseline rate of being "interpersonally dangerous",\[74\]
  - integrity risks,
  - PR-risky grants,\[74\]
  - projects that are very ambitious but have few resources,\[75\]
  - an inadequate track record.\[75\]

  Linch's junior-grantmaker lessons, reported here from a secondary summary: most within-scope projects are rejected for **personal or person–project-fit reasons**.\[76\] LTFF judges people mainly through **network reference checks** and track record. It ran about 250 grants in 2022 with about 1.5 full-time-equivalent staff, and evaluated more than 1,000 applications between January 2022 and April 2023 with a median response time of 29 days.\[74\]
- **Coefficient Giving (formerly Open Philanthropy)** RFP criteria: theory of change, track record, strategic judgement, project risks, cost-effectiveness and scale. Some technical areas ask for a "strong track record of making research progress in a difficult domain with limited feedback loops" and "deep engagement" with prior work.\[77\]\[78\]
- **Scott Alexander's Autograntor** encodes one evaluator's worldview as about 80 milestone values relative to a 1,000,000-point US–China pause, plus about 100 AI-written Common Law rulings.\[31\]\[79\] Four AIs estimating Scott's values differed by a geometric mean of 1.6x–2.6x. Human experts' own values differed from his by 2.9x–8x, and up to 15x between one pair. One milestone (HPMOR) was rated 1 point by one person and 75,000 by another.\[66\] The lesson for you: a rubric captures *one* evaluator's model reasonably well, while evaluators disagree with each other far more. Your BARS should record what *this* funder cares about, not a supposed field consensus.

**Why funders mostly don't interview, and what happened where they did.** No AI-safety funder document I found states an interview policy. The implied reasons are staff time (about 1.5 FTE at LTFF) and reliance on references. [Gap, plus inference.] Where research councils do interview, as in Dutch NWO talent schemes, interviews changed which applicants won, but funded and rejected applicants at the top were barely distinguishable on later performance.\[80\] Wellcome runs interview panels for its career awards.\[81\] An NIHR observer's account says panellists arrived with firm views and still changed scores when questions went unanswered.\[82\] The NIH mock study section showed near-zero agreement among reviewers of written proposals.\[8\] *Implication:* an interview's value depends on structure. An unstructured human chat adds the noise already seen in panel interviews, and your AI pre-interview can supply structure at no marginal staff cost.

**Recurring cruxes to encode as anchor dimensions** [inference from the sources above]: person–project fit and track record; theory of change and counterfactual impact; strategic judgement and crux awareness; downside risks (capabilities externality, PR, interpersonal and integrity concerns); and execution realism (budget, run-rate, team).

## F. Gaming and Cheating

- **Prevalence.** [Vendor data.] Fabric reports 38.5% of its interviews flagged. Dedicated overlay tools such as Cluely or Interview Coder made up 45% of flagged methods, voice mode on a second device 34%, and tab-switching 18%.\[83\]\[84\] Interview Coder markets itself as invisible to the screen detection in Zoom and Meet.\[85\]
- **What holds up.** [Inference from the Critical Decision Method, the illusion-of-explanatory-depth work and Viva, untested against cheating tools.] The strongest question types:
  - Questions that depend on the applicant's *own earlier answers* ("earlier you said X; how does that square with Y?").
  - Questions about *specific, undocumented decisions* in their own work: what they rejected and what surprised them.
  - Predictions with probabilities, later checked.
  - Short in-interview resource probes, where the material is new to everyone.
  - Consistency between documents and live answers.

  A real-time tool can draft a plausible answer to any single question. It struggles to keep a consistent first-person history across 40 minutes. Even so, assume a determined applicant with a second device can pass a text interview.
- **Response time, speech and typing signals.** I found no validation evidence for them. False positives fall disproportionately on non-native speakers, people with disabilities and anxious applicants. Viva students already reported that the voice raised their anxiety.\[86\] HireVue gave up non-verbal scoring. *Recommendation:* use timing only as a reason to ask a follow-up probe, never as a score input. [Inference.]
- **What can't be solved:** an expert colleague coaching the applicant live, or a strong model on a second device answering through the applicant's mouth. Pass candidates on to the human interview with the memo's "probe these points" list. That works because a human can ask follow-ups on exactly the spots where the AI saw weakness.

## G. Voice

- **Architecture.** [Open-source practice plus field reports.] The working pattern is: slow reasoning before the call, a lean cascaded VAD→STT→LLM→TTS loop with barge-in and semantic end-of-turn detection during the call, then strong-model scoring afterwards. DeepInterview and OpenInterview use it. Geiecke & Jaravel ran successful voice interviews with a single low-latency agent.\[19\]\[24\]\[25\] Add a **"slow lane"**: while the fast model runs phase N, a strong model reads the transcript so far and prepares the follow-up branches for phase N+1. [Inference.]
- **Transcription errors.** Score from the transcript, but keep ASR confidence per span. Have the judge treat low-confidence spans as uncertain, not wrong. Let the applicant correct the transcript before scoring, logging corrections separately so they can't rewrite their answers. [Inference.]
- **Does voice give more signal than text?** I found no evidence that it improves the validity of content assessment. HireVue now scores transcript content only. Voice does cut look-up time and is closer to a viva. Text is fairer to non-native speakers and cheaper. *Recommendation:* make text the default, with voice optional, and score both on content only.

## H. Assessing and Helping at Once

- **The tension is real.** If the system teaches applicants what evaluators want *before* the scored answers, it destroys the signal. The fix is ordering. **Score each segment's first answers before giving help.** Put the coaching (gaps, sharper framing, reading list) after the scored segment, or at the end. Score any revised answers separately as evidence of updating, which is itself a valued dimension. [Inference from formative/summative assessment design.]
- **Hidden scoring.** The EU AI Act's ban on emotion recognition in workplaces and education is a reason to avoid prosody and emotion features entirely. More broadly, applicants who are told little react badly: a hiring survey reported that 38% of candidates withdraw from processes with AI interviews and 70% were never told about them, though that comes from a secondary blog citing Greenhouse.\[87\] *Disclose:* the conversation is assessed, by an AI; the dimensions; that a human makes the decision; and how the data is used. Don't disclose per-turn weights. [Inference plus secondary source.]
- **Drawing out a proposal versus writing it.** I found no direct evidence for grant proposals. The illusion-of-explanatory-depth work shows that generating explanations exposes gaps. Coefficient Giving says it elicits proposals rather than only evaluating them.\[64\] Your "never write it for them" rule keeps the transcript a record of the applicant's own reasoning. [Inference.]
- **What a deep-research tool can't give the applicant:** the funder's specific cruxes and red flags, a rehearsal under realistic probing, a summary in the funder's own format that goes straight to evaluators, and a faster decision. Make the last of these explicit: completing the interview gets a faster or prioritized review.
- **Fairness and legal.** Allow accommodations: extra time, text instead of voice, and pausing for disability reasons. In the US, NYC Local Law 144 (bias audits) applies to *employment*, not grants. In the EU, check whether solely automated decisions with significant effects apply. Keeping a human decision-maker, as you plan, is the main safeguard. I did not do legal research for grants specifically, so get advice before deploying in the EU. [Inference.]

## Recommended Architecture (in terms of your existing components)

**Reuse unchanged**
- The append-only event log and replay. Add event types: `doc_ingested`, `claim_extracted`, `probe_generated`, `probe_asked`, `judgment_raw`, `fact_disclosed`, `help_given`.
- The free-text grader's separate-pass design, storing raw judgements and recomputing grades.
- Guardrails (grounding, no rubric leakage, resistance to injected instructions), plus a new **"never draft the proposal"** guard.
- Handling of "I don't know" and non-answers, and follow-ups on incomplete answers.
- Voice mode with pre-written questions.

**Change**
- **Learner model → ECD competency model.** Replace the per-concept knowledge state with **6 fixed latent dimensions**, each an ordinal variable with 4 levels:
  1. project clarity and theory of change
  2. crux awareness
  3. causal and mechanistic reasoning about their approach
  4. transfer and updating on new information
  5. calibration and honesty about uncertainty
  6. execution realism and self-knowledge

  Keep the log-likelihood-ratio updates. Re-interpret guess/slip as **bluff/slip rates per probe type**: a fluent generic answer has a high bluff rate, while a specific, consistent, document-matching answer has a low one. Keep the hierarchical prior, with layers for population, funder track, applicant and dimension. Keep the cap on priors seeded from documents, so that a polished proposal can't stand in for live evidence. Keep your two facets, reinterpreted as *can state* and *can defend or transfer*.
- **The prerequisite graph becomes per-claim depth ladders.** For each important claim node, the ladder runs: states it → explains why → handles an edge case → transfers to a new variant. It is a prerequisite-consistent ordering, so your exact joint posterior still works, per node. Ladder results feed the dimensions as evidence.
- **Planner.** Keep expected information gain per minute. Change the objective to *information on the dimensions closest to the funding decision*, plus *closing applicant-only facts the Autograntor needs*. Add hard constraints: every anchor item is asked, phases run in order, and no more than about 3 consecutive probes go to one claim.
- **Stopping.** Stop when each dimension's posterior entropy is below a threshold *and* all anchors and facts are covered, or when the time limit is reached. Flag in the memo any dimension still too uncertain.

**New**
- **Processing step (strong, slow model, about 3–10 minutes).**
  1. Extract the proposal's claims, theory of change, key assumptions and stated plans into a claim graph.
  2. Classify the project loosely, as a prior only, never as a routing bucket.
  3. For each key claim, generate AutoTutor-style expectations (what an experienced evaluator would want to hear) and misconceptions (common weak reasoning), plus 2–3 Critical Decision Method probes and one transfer or resource probe, each tagged with dimension, predicted diagnosticity and the bluff-resistance of the probe type.
  4. Pre-generate follow-up branches, so the live model only chooses among them.
  5. Run a public-information pass like the Autograntor's (prior work, track record) and list the **applicant-only open questions**: run-rate, runway, other funders, counterfactual, team changes, evidence for claimed outcomes.
- **Interview phases.**
  1. Elicitation (5–10 minutes): what is the project, in the applicant's own words. Update the claim graph live.
  2. Deep dive (15–25 minutes): Critical Decision Method on 2–3 real decisions; depth ladders.
  3. Anchors and evaluator questions (10–15 minutes): including the applicant-only facts.
  4. Transfer and resource probe (5 minutes).
  5. Unscored help segment (5–10 minutes): gaps, sharper framing, reading list.
- **Post-interview panel.** Three models grade against the BARS anchors, swap positions in any comparison, and are blind to the documents for the "stance" pass. Then a consistency check of documents against live answers.

**Evaluator memo contents**
1. A one-paragraph judgement and recommendation: proceed to human interview, or not.
2. A dimension profile with uncertainty and 1–2 verbatim quotes per rating.
3. Claims the applicant defended well and claims they couldn't, with transcript links.
4. Inconsistencies and red flags, labelled as observations, not verdicts.
5. **Applicant-disclosed facts**, structured and marked as self-reported and unverified, for example: "2026 run-rate $X; runway N months; other pending funders; counterfactual if unfunded; team changes".
6. "Probe these in the human interview."
7. What the system could not assess.

**Autograntor hookup.** Output item 5 as structured fields the Autograntor's open-questions section can read. In the Apart run, the Autograntor itself wrote that the estimate's level depended on facts only the applicant could supply (run-rate and the counterfactual career-entry rate per fellow), and that "one email to Apart would probably narrow the range more than another estimator would". The run-rate alone moved the mean from about 360 to about 270 points.\[66\] The dimension profile can also feed its "execution factor", which the Autograntor otherwise sets from public data. That addresses Scott's concern that it treats outputs "as average members of their category" and can't tell an exceptional team from a sham.\[66\] Caveat: self-reported facts are only as honest as the applicant. Mark them, and spot-check a random sample.

**Anchoring and rubber-stamping apply to you too.** Scott admits the Autograntor's numbers anchor his own judgement.\[79\] Your memo will do the same to the human interviewer. Mitigations: show evidence before the score; on a random 10–20% of cases, have the human interviewer form a view before seeing the AI judgement; and track how often humans disagree with the AI (a near-zero disagreement rate means rubber-stamping). Common-Law-style drift has a parallel too: if generated rubric expectations are cached and reused across applicants, review them the way Scott failed to review his Common Law.

## Verdicts on Your Design Ideas

| Idea | Verdict | Basis | What to do instead or in addition |
|---|---|---|---|
| The problem is the population, not just the document | **Supported** | Viva (polished write-ups, couldn't defend choices); NIH reviewers can't separate good from excellent | Measure separation directly: run a known-groups test before claiming it works |
| Align applicants' incentives | **Plausible, no direct evidence** | 78% chose AI interviews when given a choice (Jabarian & Henkel); Viva students found orals stressful; withdrawal reports | Offer concrete benefits (faster review, funder-specific feedback); measure completion |
| Proposal written through the conversation | **Supported, with a change** | Illusion of explanatory depth; Coefficient Giving "we elicit them" | Score first answers before coaching; score the revision as "updating" |
| Thought process over standard answers | **Supported** | Critical Decision Method; illusion of explanatory depth; Viva | Make probes depend on the applicant's own specifics and earlier answers; generic "process" questions are easy to fake with an LLM |
| Order: own project → thinking → conceptual → evaluator questions | **Supported** | The Critical Decision Method starts from the person's own incidents | Fix the anchors' position so they are comparable; put the transfer probe after the deep dive |
| Feels like a conversation; hidden scoring; timed spoken answers with no prep | **Partly contradicted** | Stealth assessment works with disclosure; anxiety and fairness evidence | Disclose that it is assessed and on what dimensions; don't disclose per-turn weights; no hard per-answer limits; text default |
| Routing graph of predetermined questions | **Contradicted** | Projects fall outside buckets; no evidence for fixed trees here | Fixed anchors plus generated per-claim probes; category used only as a prior |
| BKT-family model of their area | **Wrong family** | BKT assumes fixed skills and repeated practice | ECD Bayesian network over fixed dimensions, with evidence from per-claim depth ladders |
| Knowledge graph vs target graph, % match | **Contradicted** | Unvalidated target; false precision; invites gaming | Dimension profile with uncertainty plus a list of defended and undefended claims |
| Telling apart same-graph applicants | **Supported** | This is what dimension scoring is for | Evaluators compare memos pairwise |
| One sitting, no pausing | **Partly supported** | Stops casual look-ups, not second-device tools (Fabric) | Keep it, with accommodations; rely on contingent probes, not the clock |
| Slow thinking before, fast model live | **Supported** | DeepInterview pattern; Viva; Geiecke low latency | Add a slow lane during the call and strong-model grading after |
| Reduces cheating, doesn't end it | **Supported** | Vendor data on cheating rates; tools invisible to detection | The human interview targets the memo's weak spots |

**Austin Chen's application-as-conversation.** **Supported for information quality, unproven for friction.** Conversational intake drew richer answers than forms in Xiao et al. 2020, and in Barari et al.'s 2026 experiment with 1,800 respondents. AI interviews covered more relevant topics than human ones (Jabarian & Henkel).\[2\] But Zarouali et al. found web forms equal or better, and rated more favourably.\[15\] His point that LLMs can derive prior work from public searches is exactly what the Autograntor's pre-pass does. His point that funders don't care about long budgets matches the Autograntor's finding that a few facts (run-rate, counterfactual) dominate. *Caveat:* lower friction raises application volume, including spam. That is fine if screening is automated, as here. Pair the conversation with a short expression of interest, as Coefficient Giving does with 300-word EOIs.\[88\]

## Smallest Version Worth Building (a few days)

1. **Text only.** Processing step: claim extraction, 12–20 generated probes with expectations and misconceptions, plus the list of applicant-only facts.
2. **6 anchor questions** with first-draft BARS anchors written by you and one grantmaker.
3. **A 30-minute, five-phase interview** using your existing guardrails and follow-up logic, with a simple coverage-first planner. Turn on information-gain selection once you have priors.
4. **A post-hoc three-model grading panel**, then the memo plus an applicant summary (no % match).
5. **A demo**: run 3–5 public Manifund proposals through it, with volunteers role-playing applicants, one real expert and one motivated novice using LLM help. Feed the disclosed facts into the Autograntor mirror and show how the estimate's range narrows.

**Defer:** voice, the knowledge-graph visualization, timing and typing signals, calibration of generated-item difficulty, and multi-funder rubrics.

## Main Risks and the Cheapest Test for Each

| Risk | Cheapest test |
|---|---|
| Doesn't separate experts from polished novices | Known-groups test: about 5 real experts and about 5 motivated novices with LLM-polished proposals; check whether dimension scores separate them |
| Live LLM help defeats it | Red team: a novice with a second-device LLM tries to pass; compare their scores to the expert group |
| Grader is invalid or biased | Two grantmakers grade 20 transcripts on the BARS; per-dimension agreement with the panel; swap order to test position bias |
| Coaching contaminates the scores | Compare first-answer scores with and without prior help segments in a small A/B |
| Applicants won't engage | Offer it to about 10 real applicants; measure completion, time and a 3-item satisfaction survey |
| Unfair to non-native speakers or anxious applicants | Compare text against voice for the same people; review ASR error spans |
| Evaluators rubber-stamp the memo | Blind half of reviews to the AI judgement; compare disagreement rates |
| Generated probes are poor or leak the rubric | Human review of 50 generated probes for diagnosticity and leakage |
| The rubric becomes known and gamed | Publish the dimensions; rotate the generated probes; rely on contingency on the applicant's own answers |

## Caveats

- The strongest RCT evidence (Jabarian & Henkel) comes from high-volume hiring, not expert research evaluation, and is a working paper. Its sample is 70,884 applications in the paper; the 2,290 figure appears only in the metadata of the author's web page.
- Viva is a field report from one course, with no controlled comparison. Its stress figures are reported differently by different outlets: 83% in the paper and student newspaper, 93% in one secondary article.\[6\]\[86\]\[89\]
- Cheating prevalence numbers come from a company that sells detection.\[90\]
- I did not verify the internals or evidence of Mercor, micro1, Apriora, Karat, CodeSignal, Sapia.ai, Ribbon, Braintrust AIR, Outset, Listen Labs, Strella or Kira Talent, or of ETS conversation-based assessment. I did not find Austin Chen's X post itself, so his argument is taken from your summary.
- No AI-safety funder publishes an interview policy, and no study validates AI-scored expert interviews. Your prototype would produce the first data on this.

## Reading List (ten most useful)

1. **Scott Alexander, "Towards The Autograntor" (LessWrong, Nov 2026).** The downstream pipeline. Its Apart run shows exactly which applicant-only facts move estimates.
2. **Jabarian & Henkel, "Voice AI in Firms" (SSRN/arXiv).** The best causal evidence that AI-run structured interviews improve information collection.
3. **Ipeirotis & Rizakos, "Scalable and Personalized Oral Assessments Using Voice AI" (Viva).** The closest existing design, with engineering lessons and published prompts.
4. **Geiecke & Jaravel, "Conversations at Scale" (Review of Economic Studies) and the GitHub repo.** A validated open-source interview platform. Mind the non-commercial licence.
5. **Sackett, Zhang, Berry & Lievens (2022), Journal of Applied Psychology.** Why structure is the whole game: .42 against .19.
6. **Nye, Graesser & Hu (2014), "AutoTutor and Family".** The expectation-and-misconception dialogue scheme to use for generated probes.
7. **Shute et al. on stealth assessment and evidence-centred design.** How to turn conversational evidence into valid Bayesian-network estimates.
8. **Klein, Calderwood & MacGregor (1989), "Critical Decision Method".** The validated source of thought-process probes.
9. **Bransford & Schwartz (1999) and Schwartz & Martin (2004).** Preparation for future learning and double transfer: how to test transfer inside a single session.
10. **van Arensbergen, van der Weijden & van den Besselaar, and Pier et al. (2018, PNAS).** What interviews and written peer review actually do in research funding: a lot of influence, limited validity.

## Sources

1. [Structured vs Unstructured Interviews: Validity Compared](https://zeahire.ai/blog/structured-vs-unstructured-interviews)
2. [Voice AI in Firms: A Natural Field Experiment on Automated Job Interviews](https://www.brianheger.com/voice-ai-in-firms-a-natural-field-experiment-on-automated-job-interviews-brian-jabarian-and-luca-henkel/)
3. [Voice AI in Firms: A Natural Field Experiment on Automated Job Interviews by Brian Jabarian, Luca Henkel :: SSRN](https://dx.doi.org/10.2139/ssrn.5395709)
4. [Artificial Markets — Brian Jabarian](https://brianjabarian.org/research-artificial-markets)
5. [Scalable and Personalized Oral Assessments Using Voice AI](https://ipeirotis.org/publication/scalable-and-personalized-oral-assessments-using-voice-ai/)
6. [NYU Stern voice-AI orals: a 3-model council… · AGI Hunt](https://agihunt.info/en/papers/2603.18221)
7. [Structured Interview Validity: The Research in Numbers](https://www.noon.ai/blog/articles/356-structured-interview-validity)
8. [Low agreement among reviewers evaluating the same NIH grant applications - PubMed](https://pubmed.ncbi.nlm.nih.gov/29507248/)
9. [(PDF) Academic Talent Selection in Grant Review Panels](https://www.researchgate.net/publication/265335405_Academic_Talent_Selection_in_Grant_Review_Panels)
10. [Academic talent selection in grant review panels1 - Radboud ...](https://repository.ubn.ru.nl/bitstream/handle/2066/131867/131867p.pdf?sequence=3&isAllowed=y)
11. [(PDF) Explaining gender bias in ERC grant selection](https://www.researchgate.net/publication/326769518_Explaining_gender_bias_in_ERC_grant_selection_-_Life_Sciences_case)
12. [Early career grants, performance, and careers: A study on predictive validity of grant decisions - ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S1751157715300067)
13. [Testing the Testers: Human-Driven Quality Assessment of Voice AI Testing Platforms](https://arxiv.org/pdf/2511.04133)
14. [AI Assisted Cheating in Interviews: The 2026 Data](https://glider.ai/ai-assisted-cheating-in-interviews/)
15. [1 Comparing chatbots and online surveys for (longitudinal) data collection: An](https://lirias.kuleuven.be/server/api/core/bitstreams/ed8334ba-9210-4d5f-ba13-e9e7a66e0c68/content)
16. [\[PDF\] Tell Me About Yourself](https://www.semanticscholar.org/paper/Tell-Me-About-Yourself-Xiao-Zhou/2431bca00d77f72c7879cd71a74c25c79b50d793)
17. [GitHub - friedrichgeiecke/interviews: Conversations at Scale: Robust AI-led Interviews · GitHub](https://github.com/friedrichgeiecke/interviews)
18. [Conversations at Scale: Robust AI-Led Interviews](https://doi.org/10.1093/restud/rdag114)
19. [Conversations at Scale: Robust AI-led Interviews with a Simple Open-Source Platform - Kiel Institute](https://www.kielinstitut.de/events/seminars-workshops/kiel-cepr-research-seminar/conversations-at-scale-robust-ai-led-interviews-with-a-simple-open-source-platform/)
20. [GitHub - Colleensdan/ai\_interview: Code for the paper 'Conversations at Scale: Robust AI-led Interviews with a Simple Open-Source Platform' · GitHub](https://github.com/Colleensdan/ai_interview)
21. [Replication package for: Conversations at Scale: Robust AI-led Interviews](https://researchonline.lse.ac.uk/id/eprint/141725/)
22. [NYU professor fights AI cheating with AI-powered oral exams that cost 42 cents per student](https://the-decoder.com/nyu-professor-fights-ai-cheating-with-ai-powered-oral-exams-that-cost-42-cents-per-student/)
23. [GitHub - ngoanpv/DeepInterview: Open-source, voice-first AI mock interviewer. Upload your CV + a job description, practice out loud with an adaptive multilingual interviewer, get scored and coached on your weak areas. LiveKit · LangGraph · Next.js · GitHub](https://github.com/ngoanpv/DeepInterview)
24. [GitHub - krushantvamja/AI-Interview-Coach: Open-source (Apache-2.0), voice-first AI interview coaching platform. · GitHub](https://github.com/krushantvamja/AI-Interview-Coach)
25. [GitHub - KeentGG/OpenInterview: OpenInterview is a community-maintained fork of the inactive DeepInterview project: a voice-first, multilingual AI mock interviewer with adaptive prep, live interviews, scoring, and coaching. · GitHub](https://github.com/KeentGG/OpenInterview)
26. [GitHub - gangireddymayur/mock-interviewer · GitHub](https://github.com/gangireddymayur/mock-interviewer)
27. [GitHub - dwain-barnes/interview-room: Voice-first AI interview practice. Hold a real spoken mock interview with a local speech-to-speech pipeline and LM Studio, or go fully online with a lifelike video interviewer. Get a scored debrief at the end. · GitHub](https://github.com/dwain-barnes/interview-room)
28. [GitHub - IslamCabarli/InterviewPilot-AI: InterviewPilot AI is an intelligent interview preparation platform that simulates real technical and HR interviews using AI. It provides voice-based conversations, instant feedback, performance analysis, and personalized recommendations to help candidates improve their interview skills and confidence. · GitHub](https://github.com/IslamCabarli/InterviewPilot-AI)
29. [GitHub - sundarshankar/deskmock: Local-first AI mock interviewer. Your voice stays on-device — a local dictation tool + macOS say, no cloud voice service. Any OpenAI-compatible LLM (cloud or local) coaches you. No LiveKit, no GPU. · GitHub](https://github.com/sundarshankar/deskmock)
30. [GitHub - ekids9702122935/ai\_interview\_trainer · GitHub](https://github.com/ekids9702122935/ai_interview_trainer)
31. [GitHub - benthamite/autograntor: Scott Alexander’s Autograntor · GitHub](https://github.com/benthamite/autograntor)
32. [Anthropic/AnthropicInterviewer · Datasets at Hugging Face](https://huggingface.co/datasets/Anthropic/AnthropicInterviewer)
33. [Anthropic Launches AI Interviewer](https://getperspective.ai/blog/anthropic-interviewer)
34. [Anthropic Interviewer Tool Uses AI to Survey Users](https://theoutpost.ai/news-story/anthropic-deploys-ai-interviewer-to-quiz-claude-users-about-their-experience-with-ai-22209/)
35. [Independent auditors are struggling to hold AI companies accountable - Fast Company](https://www.fastcompany.com/90597594/ai-algorithm-auditing-hirevue)
36. [AI in Hiring Assessments: The Validity Evidence](https://www.cogn-iq.org/blog/ai-hiring-assessments/)
37. [HireVue stops using facial expressions to assess job candidates amid audit of its A.I. algorithms](https://fortune.com/2021/01/19/hirevue-drops-facial-monitoring-amid-a-i-algorithm-audit/)
38. [AI Video Interviews: Do They Work?](https://www.cogn-iq.org/blog/ai-video-interviews-validity/)
39. [AI Interview Tools and the Facial-Analysis Backlash — The AI Table](https://www.theaitable.org/blog/ai-facial-analysis-hiring)
40. [How AI Video Interviews Are Scored (Do They Read Your Face?)](https://huru.ai/ai-interview-scoring-explained-transparent-evaluation/)
41. [What HireVue Interviews Look Like: Lessons for SMBs - Truffle](https://www.hiretruffle.com/blog/hirevue-interview-questions)
42. [HireVue](https://en.wikipedia.org/wiki/HireVue)
43. [How HireVue Scoring Works (2026): What the AI Reads and Ignores](https://capstoneworkforce.com/job-seekers/hirevue-interview-scoring)
44. [Does HireVue Use AI? What It Evaluates, Explained - ZeaHire](https://zeahire.ai/blog/does-hirevue-use-ai)
45. [Making AutoTutor Agents Smarter: AutoTutor Answer](https://files.eric.ed.gov/fulltext/ED617867.pdf)
46. [http://cdp.sagepub.com/ Science Current Directions in Psychological](https://files.eric.ed.gov/fulltext/ED566388.pdf)
47. [Exploring an intelligent tutoring system as a conversation-based assessment tool for reading comprehension](https://link.springer.com/article/10.1007/s41237-018-0065-9)
48. [Stealth Assessment Valerie Shute, Xi Lu and Seyedahmad Rahimi](https://myweb.fsu.edu/vshute/pdf/sa_handbook.pdf)
49. [SCORM 2.0 White Paper: Stealth Assessment in Virtual Worlds](https://scorm.com/wp-content/assets/LETSI-white-papers/LETSI%20White%20Papers%20-%20Shute%20-%20Stealth%20Assessment%20in%20Virtual%20Worlds.doc)
50. [Measuring problem solving skills via stealth assessment in ...](https://myweb.fsu.edu/vshute/pdf/pvz.pdf)
51. [1 Best Practices and Lessons Learned of Stealth Assessment](https://myweb.fsu.edu/vshute/pdf/IJGCMS.pdf)
52. [CDM - Critical Decision Method - Gary Klein](https://www.gary-klein.com/cdm)
53. [(PDF) Critical decision method for eliciting knowledge](https://www.academia.edu/103566505/Critical_decision_method_for_eliciting_knowledge)
54. [1 Protocols for Cognitive Task Analysis Robert R. Hoffman Florida Institute for](https://www.ihmc.us/wp-content/uploads/2025/06/Protocols-for-Cognitive-Task-Analysis.pdf)
55. [Putting Mental Models to Practice Part 5: Skill Extraction - Commoncog](https://commoncog.com/putting-mental-models-to-practice-part-5-skill-extraction/)
56. [Transfer of Learning Examples: Near and Far Transfer](https://www.structural-learning.com/post/transfer-learning-complete-guide-teachers)
57. [Rethinking Transfer: A Simple Proposal with Multiple Implications](http://artstart2011.pbworks.com/f/Bransford+&+Schwartz-transfer.pdf)
58. [IA259-Royer(3).book](http://aaalab.stanford.edu/papers/Innovation+in+Transfer.pdf)
59. [Inventing to Prepare for Future Learning: The Hidden Efficiency of Encouraging](https://aaalab.stanford.edu/assets/papers/2004/Inventing_to_prepare_for_future_learning.pdf)
60. [Leonid Rozenblit & Frank Keil, The misunderstood limits of folk science: an illusion of explanatory depth - PhilPapers](https://philpapers.org/rec/ROZTML)
61. [The misunderstood limits of folk science: an illusion of explanatory depth](https://www.researchgate.net/publication/50868445_The_misunderstood_limits_of_folk_science_an_illusion_of_explanatory_depth)
62. [Illusion of explanatory depth — Central Concepts](https://centralconcepts.org/en/concepts/illusion-of-explanatory-depth/)
63. [Beyond prior knowledge: The predictive role of knowledge-building in Tutor Learning](https://arxiv.org/pdf/2508.18545)
64. [Three positive updates I made about technical grantmaking at Coefficient Giving (fka Open Phil) — LessWrong](https://www.lesswrong.com/posts/gLt7KJkhiEDwoPkae/three-things-that-surprised-me-about-technical-grantmaking)
65. [Valuing research works by eliciting comparisons from EA researchers — EA Forum](https://forum.effectivealtruism.org/posts/hrdxf5qdKmCZNWTvs/valuing-research-works-by-eliciting-comparisons-from-ea)
66. [Towards The Autograntor — LessWrong](https://www.lesswrong.com/posts/Sfkv6JF2ozmAkggKu/towards-the-autograntor)
67. [Grading Needs a Rubric, Not Intelligence](https://arxiv.org/pdf/2608.17938)
68. [When Generic Prompt Improvements Hurt: Evaluation-Driven Iteration for LLM Applications](https://arxiv.org/pdf/2601.22025)
69. [LLM as a Judge: How Model Graders Work and How to Trust Them](https://www.botminds.ai/guides/llm-as-a-judge)
70. [Mitigating Rubric Interference in LLM Judges via On-Policy Self-Distillation](https://arxiv.org/pdf/2608.14684)
71. [When AI Grades AI: What the Evidence Says About LLM-as-a-Judge - DEV Community](https://dev.to/panscience/when-ai-grades-ai-what-the-evidence-says-about-llm-as-a-judge-p13)
72. [What Does a Marginal Grant at LTFF Look Like? Funding Priorities and Grantmaking Thresholds at the Long-Term Future Fund — EA Forum](https://forum.effectivealtruism.org/posts/7RrjXQhGgAJiDLWYR/what-does-a-marginal-grant-at-ltff-look-like-funding)
73. [Mainstream Grantmaking Expertise (Post 7 of 7 on AI Governance) — LessWrong](https://www.lesswrong.com/posts/y9QEHKdqsfsXBMAkb/mainstream-grantmaking-expertise-post-7-of-7-on-ai)
74. [Long-Term Future Fund Ask Us Anything (September 2023) — EA Forum](https://forum.effectivealtruism.org/posts/ee8Pamunhqabucwjq/long-term-future-fund-ask-us-anything-september-2023)
75. [Long-Term Future Fund: April 2019 grant recommendations - Effective Altruism forum viewer](https://ea.greaterwrong.com/posts/CJJDwgyqT4gXktq6g/long-term-future-fund-april-2019-grant-decisions)
76. [Linchuan Zhang donations made](https://donations.vipulnaik.com/donor.php?donor=Linchuan+Zhang)
77. [Announcing Open Philanthropy's AI governance and policy RFP — EA Forum](https://forum.effectivealtruism.org/posts/8DRXLFminPYFqKWHv/announcing-open-philanthropy-s-ai-governance-and-policy-rfp)
78. [Research directions Open Phil wants to fund in technical AI safety — AI Alignment Forum](https://www.alignmentforum.org/posts/26SHhxK2yYQbh7ors/research-directions-open-phil-wants-to-fund-in-technical-ai)
79. [Towards The Autograntor · Ctrl AI](https://ctrlai.com/base/lesswrong-2026-11-01-towards-the-autograntor)
80. [Average panel scores before and after interview in a panel which...](https://www.researchgate.net/figure/Average-panel-scores-before-and-after-interview-in-a-panel-which-clearly-identified-a-top_fig4_263155445)
81. [Early-Career Award Interview Panel](https://wellcome.org/research-funding/guidance/how-wellcome-makes-funding-decisions/funding-application-advisory-committees/early-career-award-interview-panel)
82. [Blog - Fellowship Interview Tips: What Panels Look For](https://www.dementiaresearcher.nihr.ac.uk/blog-fellowship-interview-an-observers-insights/)
83. [How Cluely Threatens Remote Interviews and Hiring Tests](https://proctor360.com/blog/ai-proctoring-online-hiring-exams)
84. [AI Interview Cheating With Overlay Tools: Data, Trends, and Detection in 2026 — Zero Assist Blog](https://www.zeroassist.in/blog/ai-interview-cheating-overlay-tools)
85. [Meet the 21-year-old helping coders use AI to cheat in Google and other tech job interviews](https://www.cnbc.com/2025/03/09/google-ai-interview-coder-cheat.html)
86. [Stern professors use AI-led oral exams to test student comprehension - Washington Square News](https://nyunews.com/news/2026/01/28/stern-professors-ai-exams/)
87. [38% of tech candidates cheat with AI in interviews](https://connectingpeople.io/blog/ai-cheating-interviews-2026/)
88. [AI Safety Research Grants (Open Philanthropy) (2026)](https://grantedai.com/grants/ai-safety-research-grants-open-philanthropy-open-philanthropy-d80b798b)
89. [Oral Exams Capture Thinking, Not Just Answers in the AI Age](https://reboot-foundation.org/using-ai-to-bring-back-oral-exams-and-deepen-critical-thinking/)
90. [AI Interview Cheating Statistics 2026: The Complete Data](https://interviewman.com/blog/ai-interview-cheating-statistics-2026)

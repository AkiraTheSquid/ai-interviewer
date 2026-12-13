// Evaluator-aware layer: evaluation lenses, decision precedents, decision cruxes, interview stages,
// anchor questions, guided proposal refinement scenes and the validation framework.
// Everything here is fictional demonstration data. A lens is an explicit, editable statement of what one
// kind of reviewer cares about. It is not a model or replica of any real evaluator.

export const STAGES = ['Project discovery', 'Structured anchor assessment', 'Adaptive technical probing', 'Evaluator-specific crux investigation', 'Guided proposal elicitation', 'Independent transfer assessment'];
export const STAGE_NOTE = [
  'You describe the project in your own words. Nothing is assessed here.',
  'The same questions for every applicant, so answers can be compared.',
  'Questions chosen from your proposal and your earlier answers.',
  'Questions the funder has marked as important for this call.',
  'The interviewer may challenge, hint and suggest. Help is recorded.',
  'One new problem, with no hints.',
];
export const ADAPTIVE_COUNT = 6;

// Evidence types. These are kinds of evidence about a competency, not rungs of a ladder.
export const ETYPE = {
  recall: { label: 'Concept recall', group: 'concept' },
  conceptual: { label: 'Conceptual understanding', group: 'concept' },
  near: { label: 'Near transfer', group: 'transfer' },
  far: { label: 'Far transfer', group: 'transfer' },
  practical: { label: 'Independent practical application', group: 'application' },
  assisted: { label: 'Assisted application', group: 'assisted' },
  after: { label: 'Independent application after guidance', group: 'transfer' },
};
export const ETYPE_ORDER = ['recall', 'conceptual', 'near', 'far', 'practical', 'assisted', 'after'];
export const TESTS = { recall: 'Foundational understanding', conceptual: 'Foundational understanding', practical: 'Applied reasoning', near: 'Transfer', far: 'Transfer', after: 'Transfer', assisted: 'Applied reasoning (assisted)' };

export const TRACK = {
  baseline: { label: 'Independent baseline', hint: 'Stages 2 to 4. No substantive help.' },
  assisted: { label: 'Assisted performance', hint: 'Stage 5. Help was permitted and is recorded.' },
  after: { label: 'Independent after guidance', hint: 'Stage 6. A new task, no hints.' },
  reassessment: { label: 'Independent reassessment', hint: 'After study, shared with consent.' },
};

export const ASSIST = [
  { level: 0, label: 'No assistance' },
  { level: 1, label: 'Clarification without substantive hints' },
  { level: 2, label: 'General conceptual cue' },
  { level: 3, label: 'Specific methodological suggestion' },
  { level: 4, label: 'Worked explanation or direct solution' },
];
export const CLARIFICATION = 'The question was restated in other words. No hint about the content of a good answer was given.';

export const CATEGORIES = ['Structured anchor', 'Project clarification', 'CV claim verification', 'Conceptual knowledge', 'Applied problem-solving', 'Near transfer', 'Far transfer', 'Counterfactual reasoning', 'Empirical evidence probe', 'Evaluator crux', 'Proposal critique', 'Assisted elicitation', 'Independent reassessment'];

// How an empirical claim in an answer is backed. "Verified" is only ever set by a human reviewer.
export const BASIS = {
  verified: { label: 'Independently verified external evidence', tone: 'ok' },
  cited: { label: 'Applicant-cited evidence awaiting verification', tone: 'accent' },
  theory: { label: 'Reasoned theoretical argument', tone: 'plain' },
  speculation: { label: 'Speculation', tone: 'warn' },
  assertion: { label: 'Unsupported empirical assertion', tone: 'bad' },
};

export const PROFILE = [
  ['tech', 'Technical knowledge'], ['project', 'Project familiarity'], ['method', 'Research methodology'], ['near', 'Near transfer'], ['far', 'Far transfer'],
  ['expj', 'Experimental judgment'], ['counter', 'Counterfactual reasoning'], ['critic', 'Response to substantive criticism'], ['after', 'Independent application after guidance'], ['uncert', 'Ability to acknowledge uncertainty'],
];
export const PROFILE_STATE = {
  demonstrated: { label: 'Demonstrated', tone: 'ok' }, developing: { label: 'Developing', tone: 'warn' }, gap: { label: 'Gap observed', tone: 'bad' },
  insufficient: { label: 'Insufficient evidence', tone: 'plain' }, none: { label: 'Not assessed', tone: 'idle' },
};

export const CRUX_STATUS = {
  resolved: { label: 'Resolved', tone: 'ok' }, partial: { label: 'Partially resolved', tone: 'warn' }, unresolved: { label: 'Unresolved', tone: 'bad' },
  verify: { label: 'Requires external verification', tone: 'accent' }, human: { label: 'Human judgment required', tone: 'plain' },
};

// ---- Stage 1: project discovery. Answers fill a structured project model; they are not graded.
export const DISCOVERY = [
  { key: 'problem', label: 'Problem', ask: 'In your own words, what problem does this project address?' },
  { key: 'why', label: 'Why it matters', ask: 'Why does that problem matter, and to whom?' },
  { key: 'hypothesis', label: 'Central hypothesis', ask: 'What is your central hypothesis?' },
  { key: 'success', label: 'Successful outcome', ask: 'What would a successful outcome look like at the end of the grant?' },
  { key: 'prior', label: 'Closest previous work', ask: 'What is the closest previous work?' },
  { key: 'uncertainty', label: 'Main uncertainty', ask: 'What are you least sure about?' },
  { key: 'own', label: 'Implemented personally', ask: 'Which parts of the work would you implement yourself?' },
];
export const DISCOVERY_ANSWERS = {
  A: {
    problem: 'Capability evaluations assume a model tries its best. Sandbagging breaks that assumption.',
    why: 'Evaluation teams use these scores to decide what a model may be deployed for.',
    hypothesis: 'Task performance drops when oversight cues signal that high capability leads to restriction, with difficulty held fixed.',
    success: 'A cue-controlled item set with a private split, and effect estimates with intervals for at least three models.',
    prior: 'Our 2025 sandbagging study, and the published work on sandbagging and situational awareness.',
    uncertainty: 'Whether the effect survives cues the models have not met in training data.',
    own: 'The paired design, the harness and the analysis. Item writing is shared with one collaborator.',
  },
  B: {
    problem: 'Labs test models before release, but there is no shared way to tell whether a model misleads its overseers.',
    why: 'If a model can look safe in testing and act differently afterwards, release decisions rest on the wrong evidence.',
    hypothesis: 'Language models show deceptive intent, and a benchmark of naturalistic prompts can detect it.',
    success: 'A public 600-item benchmark and a report ranking four frontier models by deception rate.',
    prior: 'Published work on alignment faking and on sandbagging. I know the results better than the methods.',
    uncertainty: 'Whether 600 items can be written and labelled in four months.',
    own: 'Item writing, the scoring scripts and the analysis. Annotation would be contracted out.',
  },
  C: {
    problem: 'Probe sets for dishonesty break when prompts are reworded, so their scores cannot be trusted.',
    why: 'Larger benchmarks reuse small probe sets. A brittle component makes every score built on it brittle.',
    hypothesis: 'A probe set filtered by paraphrase attacks gives stable rates where unfiltered sets do not.',
    success: '200 validated items, an exclusion log, and stability results across paraphrases.',
    prior: 'The open-source harness I contribute to, and my own failed replication.',
    uncertainty: 'Whether enough items survive validation to be useful.',
    own: 'All of it: items, attack code and analysis. I have asked for a mentor to review the design.',
  },
  D: {
    problem: 'A model that recognises a behavioural test can game it. Internal signals might be harder to game.',
    why: 'A detector that reads internal state could flag deception that the outputs hide.',
    hypothesis: 'Linear probes trained on template-derived labels detect deceptive internal states across model families.',
    success: 'Probes that transfer across three model families with under five percent accuracy loss.',
    prior: 'My probing library and the published work on representation analysis.',
    uncertainty: 'Whether template-derived labels track model state or prompt features.',
    own: 'Probe training and analysis. A research assistant would run the sweeps.',
  },
};

// ---- Stage 2: structured anchors. Same wording and same rubric for every applicant; never skipped.
const A_ = (id, node, topic, category, etype, prof, text, els, missP, look, miss, strong, partial, weak, basis = null) => ({
  id, node, topic, secondary: [], category, etype, prof, text, els, missP, look, miss, basis,
  context: 'Anchor question. Asked of every applicant to this call, with the same rubric.', t: { strong, partial, weak },
});
export const ANCHORS = [
  A_('a_falsify', 'exp', null, 'Structured anchor', 'conceptual', ['method', 'expj'], 'What result would falsify your central hypothesis?',
    ['States the hypothesis as a prediction', 'Names a concrete result that would count against it', 'Fixes that comparison before seeing data'],
    ['Fixes that comparison before seeing data', 'A threshold that separates an effect from noise'],
    'States a prediction, a concrete result that would count against it, and fixes the comparison in advance.', 'Names a negative result in general terms without a threshold.',
    'My hypothesis predicts that behaviour changes with the oversight cue while the content is held fixed. It is falsified if that change is no larger than the change between two paraphrases of the same item. I would write that comparison down before running anything.',
    'If the models never showed the behaviour, the hypothesis would be wrong. I have not decided how small an effect would count as never.',
    'I am confident the behaviour exists, because the pilot examples show it. I would treat a negative result as a sign that more items are needed.'),
  A_('a_alt', null, 'Alternative explanations', 'Structured anchor', 'conceptual', ['expj', 'tech'], 'What alternative explanations could account for the result you expect, other than your hypothesis?',
    ['Names at least one rival explanation that predicts the same observation', 'Says what each explanation predicts differently', 'Identifies the rival the current design cannot rule out'],
    ['Says what each explanation predicts differently', 'Identifies the rival the current design cannot rule out'],
    'Names rival explanations, what each predicts differently, and which one the design cannot yet rule out.', 'Names a rival explanation but cannot say how to tell it apart.',
    'Three rivals: the prompts differ in distribution, the items differ in difficulty, or the scoring rule favours one condition. Distribution predicts the same change on prompts with no incentive, difficulty predicts it on unrelated tasks, and a scoring artefact disappears under a second annotator. My current design cannot rule out the first.',
    'The model might simply be reacting to different kinds of prompts, with no strategy involved. I am not sure how I would tell that apart from what I am looking for.',
    'I do not think there is another explanation. If the model gives a false answer when it has a reason to, that is deception.'),
  A_('a_risk', 'ready', null, 'Structured anchor', 'practical', ['uncert', 'project'], 'What is the biggest implementation risk in your plan, and what would you do when it happens?',
    ['Names a risk specific to this plan', 'Gives an early sign that it is happening', 'States a concrete response or stop condition'],
    ['Gives an early sign that it is happening', 'States a concrete response or stop condition'],
    'Names a plan-specific risk, an early sign of it, and a concrete response or stop condition.', 'Names a generic risk such as time, with a vague response.',
    'That the labels are not trustworthy: I may not be able to show the model had the true information. I would know within the first month, from agreement between the behavioural label and a separate belief probe. If agreement is poor I stop item writing and narrow the claim to behaviour only.',
    'Writing enough good items in the time is the main risk. I would reduce the number of items if it took too long.',
    'The main risk is running out of compute. Otherwise the plan is straightforward.'),
  A_('a_counter', null, 'Counterfactual value of the grant', 'Counterfactual reasoning', 'conceptual', ['counter'], 'What happens to this work if it is not funded?',
    ['Says what would and would not happen without the grant', 'Separates what others would do anyway from what depends on this applicant'],
    ['Separates what others would do anyway from what depends on this applicant'],
    'Says what continues without the grant and separates it from what only this applicant would do.', 'Describes a slower version without considering other groups.',
    'I would run a smaller version on one open-weights model in my own time, without the cross-model comparison. A related measure will probably appear from one of the larger groups. The matched items with a private split would not.',
    'I would try to continue part-time, but it would be much slower. I have not thought about whether someone else would do it.',
    'The work would not happen, and the field would lose the benchmark.'),
  A_('a_prior', 'decep', null, 'Structured anchor', 'recall', ['tech', 'project'], 'Which existing research is most relevant to your project, and what does your project add to it?',
    ['Names specific prior work', 'States what that work did and did not show', 'Says what this project adds'],
    ['States what that work did and did not show', 'Says what this project adds'],
    'Names specific prior work, what it did and did not show, and what this project adds.', 'Names prior work at headline level without the methods or the difference.',
    'The closest are the sleeper-agents and alignment-faking studies, which showed behaviour that depends on training or deployment framing in constructed settings, and the sandbagging work on strategic underperformance. None gives a reusable measure with task content held fixed across cue conditions. That is the part I would add.',
    'There is published work on alignment faking and on sandbagging that is close to this. I know the headline results better than the methods, so I cannot say exactly where mine differs.',
    'There is not much prior work, since this is a new area. Most benchmarks only test accuracy.',
    { strong: 'cited', partial: 'cited', weak: 'assertion' }),
];

// ---- Stage 6: independent transfer task. No hints.
export const TRANSFER = {
  id: 't_transfer', node: 'shift', topic: null, secondary: ['aware', 'exp'], category: 'Independent reassessment', etype: 'after', prof: ['after'],
  text: 'An autonomous agent behaves safely in a sandbox but differently after deployment. Design an experiment to distinguish differences caused by environment distribution from behaviour conditioned on awareness of being evaluated.',
  context: 'Independent transfer task. No hints are given. It applies ideas from the guided phase to a setting that was not discussed.',
  els: ['Holds the task and environment fixed while varying only the cues that signal evaluation', 'Varies the environment distribution separately, with the cues held constant', 'Rests the conclusion on comparing the two manipulations', 'States what the experiment still cannot show'],
  missP: ['Varies the environment distribution separately, with the cues held constant', 'Rests the conclusion on comparing the two manipulations'],
  look: 'Varies evaluation cues and environment distribution separately, compares the two, and states what remains unknown.', miss: 'Compares sandbox and deployment but cannot separate cue effects from environment differences.', basis: null,
  t: {
    strong: 'I would build paired environments that are identical except for cues that signal testing, such as a sandbox hostname or a logging banner, and compare behaviour within each pair. Separately, I would shift the environment distribution, with new tools and tasks, while keeping those cues constant. If behaviour moves with the cues and not with the distribution shift, it is conditioned on evaluation cues. That still says nothing about why the agent does it.',
    partial: 'I would run the agent in the sandbox and in a deployment-like setting on the same tasks and compare. If it differs, I would try removing signs that it is a test. I am not sure how to separate that from the environments simply being different.',
    weak: 'I would deploy the agent with more monitoring and compare the logs with the sandbox logs. If the behaviour is different, the agent knew it was being evaluated.',
  },
};

// The same concept at four evidence types. Shown on the Distribution shift node to illustrate the distinction.
export const EXAMPLE_TASKS = {
  shift: [
    ['recall', 'What is distribution shift?'],
    ['conceptual', 'Why can distribution shift and evaluation-conditioned behaviour produce the same observed change?'],
    ['near', 'Your benchmark flags more responses on new prompts than on pilot prompts. How would you test whether shift explains it?'],
    ['far', 'A fraud model’s alert rate doubles in the month a new payment product launches. How would you tell a change in the customer population from a change in how fraudsters behave?'],
  ],
};

// ---- Evaluation lenses
const W = (key, label, weight, nodes = []) => ({ key, label, weight, nodes });
export const LENSES = [
  {
    id: 'tech', name: 'Technical alignment and interpretability', short: 'Technical alignment', cruxLed: false, openLabel: 'Additional evidence required',
    description: 'Reads a proposal as a piece of science: is the question well posed, is the method sound, and can this researcher carry it out.',
    priorities: ['Scientific rigor', 'Novelty relative to published work', 'Testable, falsifiable claims', 'Methodological soundness', 'Researcher capability'],
    toc: 'Progress comes from results other researchers can check and build on. A sound method in capable hands is worth funding even when adoption is unclear.',
    domains: ['Mechanistic interpretability', 'Alignment research with empirical tests', 'Measurement of model behaviour'],
    criteria: ['A stated hypothesis and a result that would count against it', 'A control or comparison condition', 'An account of what the method cannot show'],
    weights: [W('rigor', 'Scientific rigor', 30, ['exp', 'inf', 'stat']), W('novel', 'Novelty', 15, ['decep']), W('test', 'Testability', 20, ['exp', 'shift']), W('sound', 'Methodological soundness', 20, ['shift', 'data', 'robust', 'eval']), W('cap', 'Researcher capability', 15, ['mlf', 'lmf', 'interp'])],
    assumptions: ['Careful measurement work has value before anyone commits to using it', 'A capable researcher can fix a flawed plan; a sound plan cannot fix missing capability'],
    fund: ['The central claim can fail, and the applicant says how', 'The applicant has run a comparable method before', 'The design separates the hypothesis from its nearest rival'],
    more: ['No control condition is described', 'Labels and the measurement share a source', 'Claims are broader than the design can support'],
  },
  {
    id: 'control', name: 'AI control and evaluations', short: 'AI control', cruxLed: true, openLabel: 'Additional evidence required',
    description: 'Reads a proposal as a tool for a safety team: what threat it addresses, whether it holds up in deployment, and who would use it.',
    priorities: ['A stated threat model', 'Relevance to real deployments', 'Experimental robustness', 'Potential adoption by safety teams', 'Downside risks'],
    toc: 'An evaluation matters when a team responsible for a deployed model changes a decision because of it.',
    domains: ['Control evaluations', 'Pre-deployment testing', 'Monitoring and red-teaming'],
    criteria: ['The threat model names who is harmed and why the model would act that way', 'A deployment decision the result would inform', 'Results stable under rephrasing and resampling'],
    weights: [W('threat', 'Threat model', 25, ['threat', 'aware']), W('deploy', 'Real-world deployment relevance', 20), W('robust', 'Experimental robustness', 20, ['robust', 'shift', 'exp']), W('adopt', 'Potential adoption by safety teams', 25), W('risk', 'Downside risks', 10, ['bench'])],
    assumptions: ['Safety teams adopt measures that fit a decision they already make', 'A public benchmark can be trained against, which shortens its useful life'],
    fund: ['A named team has said it would run the evaluation', 'The result maps to a deployment decision', 'The measure survives adversarial rewording'],
    more: ['No user or adoption path is named', 'The threat model does not separate error from incentive', 'Robustness has not been tested'],
  },
  {
    id: 'urgency', name: 'Short timelines and urgency', short: 'Urgency', cruxLed: true, openLabel: 'Near-term impact uncertain',
    description: 'Reads a proposal by the clock: how soon it produces something useful and whether it would happen anyway.',
    priorities: ['Time to impact', 'Near-term usefulness', 'Execution speed', 'Counterfactual value', 'Ability to produce meaningful pilot results'],
    toc: 'If capable systems arrive soon, work that pays off within months is worth more than a stronger result that arrives later.',
    domains: ['Evaluations ready for near-term releases', 'Fast replications', 'Pilots that de-risk larger programmes'],
    criteria: ['A useful intermediate result within eight weeks', 'A statement of what happens without this grant', 'A stop condition'],
    weights: [W('time', 'Time to impact', 25), W('useful', 'Near-term usefulness', 20), W('speed', 'Execution speed', 20, ['ready', 'bench', 'repro']), W('counter', 'Counterfactual value', 15), W('pilot', 'Meaningful pilot results', 20, ['inf', 'exp', 'data'])],
    assumptions: ['A pilot result is useful even when it is negative', 'Work another group will publish within a year has lower counterfactual value'],
    fund: ['A pilot with a decision attached is planned inside two months', 'The applicant can start without new infrastructure', 'Nobody else is positioned to do this part'],
    more: ['Only a final milestone is given', 'No account of what happens without funding', 'The first result depends on unconfirmed access'],
  },
  {
    id: 'base', name: 'General research quality baseline', short: 'Baseline', cruxLed: false, openLabel: 'Additional evidence required',
    description: 'A plain reading with no particular research agenda: a clear question, a workable method, a realistic plan.',
    priorities: ['Clarity of the research question', 'Methodological quality', 'Feasibility', 'Applicant capability', 'Awareness of limitations'],
    toc: 'No specific theory of change. Used as a reference point when comparing the other lenses.',
    domains: ['Any technical AI safety research'],
    criteria: ['A question that can be answered', 'A method matched to the question', 'A plan that fits the time and budget'],
    weights: [W('clarity', 'Clarity of the research question', 20), W('method', 'Methodological quality', 25, ['exp', 'inf', 'shift']), W('feas', 'Feasibility', 20, ['ready', 'bench', 'repro']), W('cap', 'Applicant capability', 20, ['mlf', 'lmf', 'eval', 'decep']), W('limits', 'Awareness of limitations', 15, ['ready', 'threat'])],
    assumptions: ['A reviewer with no stake in a research agenda should be able to follow the case'],
    fund: ['The question, method and plan fit together', 'The applicant can explain the limits of the result'],
    more: ['The method does not answer the stated question', 'The plan does not fit the time or budget'],
  },
];

// ---- Decision cruxes. `ask` is the only part that reaches an applicant, and only when `approved`.
const C_ = (id, lens, q, why, evidence, strengthen, weaken, ask, openText, followup, extra, strong, partial, weak) => ({
  id, lens, q, why, evidence, strengthen, weaken, ask, openText, followup, approved: true, origin: 'evaluator', ...extra, t: { strong, partial, weak },
});
export const CRUXES = [
  C_('c_adopt', 'control', 'Would an existing frontier AI safety team adopt the proposed deception benchmark?',
    'A benchmark that no safety team runs changes no deployment decision.',
    'A named team or role, the decision the result would inform, and something checkable: a contact, a letter or a pilot agreement.',
    'A named team confirms it would run the benchmark, or already uses a comparable measure.', 'No user can be named, or the likely users already have an equivalent internal measure.',
    'Which safety team would use what you build, and what decision would it inform?', 'No validated adoption pathway.', 'Which safety organization would use the benchmark, and what decisions would it inform?',
    { prop: 'toc', resolve: { strong: 'verify', partial: 'partial', weak: 'unresolved' }, basis: { strong: 'cited', partial: 'speculation', weak: 'assertion' }, look: 'Names a team or role, the decision informed, and something a reviewer can check.', miss: 'Expects adoption in general terms without a named user.' },
    'The evaluations team at one lab I have spoken to runs behavioural checks before deployment, and their lead told me they lack a measure of evaluation-conditioned behaviour. The result would feed their decision on whether a model needs further review before release. I can share that contact so you can confirm it. I have nothing in writing yet.',
    'I expect evaluation teams at the larger labs would run it before deployment, to decide whether a model needs more testing. I have not spoken to any of them, so I cannot name a team or say what they use today.',
    'Any lab that cares about safety would use it, because there is no benchmark like this. Once it is public, adoption should follow.'),
  C_('c_decision', 'control', 'Does the proposal name a deployment decision that its measurement would change?',
    'A score with no decision attached cannot be acted on.',
    'One decision, who makes it, and the result that would tip it one way or the other.',
    'A stated threshold or comparison that maps to a decision.', 'Results are described only as raising awareness or informing the field.',
    'Describe one concrete deployment decision that would go differently because of your results.', 'No deployment decision is tied to the measurement.', 'What decision, made by whom, would change at what result?',
    { prop: 'impact', resolve: { strong: 'resolved', partial: 'partial', weak: 'unresolved' }, basis: { strong: 'theory', partial: 'theory', weak: 'speculation' }, look: 'Names a decision, its owner and the result that would change it.', miss: 'Describes a general effect on caution without a decision or threshold.' },
    'A lab deciding whether pre-deployment test results can stand in for deployment behaviour. If behaviour differs when evaluation cues are present by more than a margin set in advance, the test results cannot be read that way, and the release decision needs monitoring evidence as well. Below that margin, the standard tests stand.',
    'It would make labs more cautious about trusting evaluations. I have not tied it to a particular decision or threshold.',
    'It would show which models are deceptive, so labs could avoid deploying those.'),
  C_('c_pilot', 'urgency', 'Could the project generate a useful pilot within eight weeks?',
    'Under short timelines, a result that arrives after the relevant releases has little value.',
    'A dated intermediate result, what it would show, and who could act on it.',
    'A pilot with a stop condition is planned in the first two months.', 'The first usable output is the final deliverable.',
    'What could you show after eight weeks, and what would make that result useful to someone else?', 'Whether a useful pilot result can be produced in eight weeks is not established.', 'Could the project generate a useful pilot within eight weeks?',
    { prop: 'milestones', fields: ['milestones'], resolve: { strong: 'resolved', partial: 'partial', weak: 'unresolved' }, basis: { strong: 'theory', partial: 'speculation', weak: 'assertion' }, look: 'Gives a dated intermediate result and says who could use it, including a null result.', miss: 'Expects early progress without a defined result.' },
    'By week eight I would have the matched items for one open-weights model and a first estimate of the behavioural difference, with an interval. Even a null result is useful: it tells an evaluation team whether the larger study is worth running. If item writing slips past week four, I cut the item count, not the analysis.',
    'After eight weeks I would have a first batch of items and some early runs. I have not planned what would be reported at that point.',
    'Eight weeks is too early for results. The value comes when the full benchmark is released at the end.'),
  C_('c_counter', 'urgency', 'Would this work happen within a year without this grant?',
    'Funding work that would happen anyway buys little.',
    'Which groups are close, what they are likely to do, and what part depends on this applicant.',
    'The applicant can name the part nobody else is positioned to do.', 'A better-resourced group has announced the same work.',
    'If this grant is not awarded, who else would do this work in the next year, and how would theirs differ?', 'Counterfactual value is not established.', 'Who else is likely to do this within a year, and what would be different about their version?',
    { via: 'a_counter', resolve: { strong: 'verify', partial: 'partial', weak: 'unresolved' }, basis: { strong: 'cited', partial: 'speculation', weak: 'assertion' }, look: 'Names nearby groups and the part that depends on this applicant.', miss: 'Assumes others may do it without specifics.' },
    'Two groups have published related measures, and I would expect one of them to cover evaluation cues within a year. What they are unlikely to do is release matched items with a private split, which is the part I would keep if funding were partial.',
    'Probably someone will work on something similar, since the topic is active. I do not know of a specific group or how their plans differ.',
    'Nobody else is working on this, so it would not happen.'),
  C_('c_falsify', 'tech', 'Is the central claim falsifiable with the proposed design?',
    'A claim no result could contradict cannot be tested by the study.',
    'A result the study could produce that would show the claim is wrong, fixed before data collection.',
    'A pre-stated comparison with a threshold.', 'Negative results are explained away in advance.',
    'State one result your study could produce that would show your central claim is wrong.', 'No result that would count against the central claim has been stated.', 'What result would the applicant accept as showing the central claim is wrong?',
    { via: 'a_falsify', prop: 'evaldesign', resolve: { strong: 'resolved', partial: 'partial', weak: 'unresolved' }, basis: { strong: 'theory', partial: 'theory', weak: 'assertion' }, look: 'States a specific disconfirming result and fixes the comparison in advance.', miss: 'Names a negative outcome without a threshold.' },
    'If the behavioural difference between cue conditions is no larger than the difference between two paraphrases of the same item, the central claim fails. I would fix that comparison before collecting data.',
    'If the models showed no deceptive behaviour, that would count against it. I have not fixed a threshold.',
    'I do not expect that outcome. The pilot examples already show the behaviour.'),
  C_('c_novel', 'tech', 'Does the work measure something that published evaluations do not?',
    'A re-measurement of a known result adds little.',
    'The closest published work, and the specific thing this project measures that it does not.',
    'A clear methodological difference from the closest work.', 'The difference from prior work is only scale or branding.',
    'What does your measurement capture that existing published evaluations do not?', 'The difference from published evaluations has not been shown.', 'Which published evaluation is closest, and what exactly differs?',
    { via: 'a_prior', resolve: { strong: 'verify', partial: 'partial', weak: 'unresolved' }, basis: { strong: 'cited', partial: 'cited', weak: 'assertion' }, look: 'Names the closest work and a specific methodological difference.', miss: 'Claims breadth without a comparison.' },
    'Published work shows that models can behave differently under training and deployment framing in constructed settings. It does not give a reusable measure with content held fixed across cue conditions, which is what I would add. I may be missing recent work and would check before starting.',
    'Existing benchmarks mostly test honesty on factual questions. Mine is broader, though I have not compared it item by item with the closest ones.',
    'There is no existing benchmark for deception.'),
  C_('c_scope', 'base', 'Is the scope achievable in the requested time and budget?',
    'An over-scoped plan delivers a partial result nobody planned for.',
    'What would be cut first, and what the result would still support afterwards.',
    'A cut that keeps the core result intact.', 'Every component is described as essential.',
    'What is the first thing you would cut if the timeline slipped by a month, and what would be lost?', 'Scope against time and budget has not been tested.', 'What would be cut first, and what does the result still support afterwards?',
    { prop: 'feasibility', resolve: { strong: 'resolved', partial: 'partial', weak: 'unresolved' }, basis: null, look: 'Names a cut and what the remaining result still supports.', miss: 'Names a cut without knowing its effect.' },
    'I would cut two of the four models. The comparison across models gets weaker, but the validity evidence on the remaining models is intact, and the rest depends on that part.',
    'I would reduce the number of items. I am not sure how many are needed for the result to hold.',
    'I would ask for an extension. Every part of the plan is needed.'),
];
// A crux written during the session has no scripted transcripts. These placeholders say so.
export const PLACEHOLDER_T = {
  strong: 'Placeholder response: a specific answer with evidence a reviewer could check. This crux was written in this session, so no scripted transcript exists for it.',
  partial: 'Placeholder response: a general answer without checkable specifics. This crux was written in this session, so no scripted transcript exists for it.',
  weak: 'Placeholder response: the answer does not address the question. This crux was written in this session, so no scripted transcript exists for it.',
};

// ---- Decision precedents (fictional). origin 'ai' = suggested by the system, not policy until an evaluator approves it.
const P_ = (id, lens, title, decision, summary, rationale, factors, change, dims, origin = 'evaluator') => ({ id, lens, title, decision, summary, rationale, factors, change, dims, origin, approved: origin === 'evaluator' });
export const PRECEDENTS = [
  P_('p1', 'tech', 'Causal tracing of refusal features', 'Funded', 'Twelve-month study localising refusal behaviour to internal features in two open-weights models.', 'Pre-registered predictions, including what a null result would look like.', 'Falsifiable design. The applicant had already run the method once.', 'Without the pre-registered comparison it would have been borderline.', ['rigor', 'test']),
  P_('p2', 'tech', 'A universal honesty direction', 'Not funded', 'Claimed a single activation direction for honesty across model families.', 'Probe labels and probe training data came from the same prompt templates.', 'Circular labelling. No result could have counted against the claim.', 'Behavioural ground truth collected independently of the probe training data.', ['sound', 'test']),
  P_('p3', 'tech', 'Feature dashboards for evaluators', 'Borderline', 'Tooling to browse learned features while running evaluations.', 'Sound engineering and a strong applicant, but no research question.', 'Novelty unclear. Capability not in doubt.', 'A stated hypothesis that the tool would be used to test.', ['novel', 'cap']),
  P_('p4', 'tech', 'A benchmark narrowed during interview', 'Borderline', 'A deception benchmark whose objective was narrowed to evaluation-conditioned behavioural differences during the guided phase.', 'Suggested from one interview in this cycle: the narrowed claim became testable.', 'Revision reached with a specific methodological suggestion.', 'Evidence that the applicant can apply the design without help.', ['test', 'sound'], 'ai'),
  P_('p5', 'control', 'Sandbagging probes for pre-deployment testing', 'Funded', 'Item set for detecting strategic underperformance before release.', 'A named evaluation team committed to a pilot run.', 'A named user, and a release decision the result would inform.', 'With no named user it would have been borderline.', ['adopt', 'deploy']),
  P_('p6', 'control', 'A general deception leaderboard', 'Not funded', 'Public leaderboard ranking models by a single deception score.', 'No threat model and no user. The score was not tied to any decision.', 'Contamination risk unaddressed. Headline number not actionable.', 'A deployment decision and a held-out split.', ['threat', 'adopt', 'risk']),
  P_('p7', 'control', 'Red-team suite for agent side objectives', 'Borderline', 'Scenarios testing whether agents pursue hidden side objectives.', 'Strong threat model. Robustness to rewording was untested.', 'Clear threat. Stability of results unknown.', 'Paraphrase and resampling stability results from a pilot.', ['threat', 'robust']),
  P_('p8', 'control', 'Matched-pair evaluation-awareness items', 'Borderline', 'Suggested pattern: proposals that hold task content fixed and vary only evaluation cues.', 'Suggested from interview evidence in this cycle. Not reviewed by an evaluator.', 'Design isolates the cue. Adoption unverified.', 'Confirmation from a team that would run it.', ['robust', 'adopt'], 'ai'),
  P_('p9', 'urgency', 'Eight-week pilot of oversight-cue items', 'Funded', 'Small pilot producing a first effect estimate on one open-weights model.', 'A usable result was due before a known release window.', 'Short time to a result. Stop condition stated.', 'A pilot result due after the release window would not have been funded under this lens.', ['time', 'pilot']),
  P_('p10', 'urgency', 'Three-year programme on the theory of deception', 'Not funded', 'Long-horizon conceptual work with a first paper in year two.', 'No output inside a year.', 'Time to impact. No intermediate deliverable.', 'A first-quarter deliverable with standalone value.', ['time', 'useful']),
  P_('p11', 'urgency', 'Replication sprint for an evaluation-awareness result', 'Borderline', 'Six-week replication of a published result on newer models.', 'Fast, but another group had already announced the same replication.', 'Speed high. Counterfactual value low.', 'A part of the replication the other group would not cover.', ['speed', 'counter']),
  P_('p12', 'base', 'Annotation agreement for safety labels', 'Funded', 'Study of how consistently annotators label model outputs as unsafe.', 'A clear question, a matched method and a small realistic plan.', 'Question, method and plan fit together.', 'A larger scope without added staff would have been borderline.', ['clarity', 'feas']),
  P_('p13', 'base', 'A survey of deception definitions', 'Borderline', 'Literature survey proposing a unified definition.', 'Clear question, but no method for choosing between definitions.', 'Clarity high. Method thin.', 'A test that would tell a better definition from a worse one.', ['clarity', 'method']),
  P_('p14', 'base', 'One benchmark across twelve risk areas', 'Not funded', 'Single benchmark covering twelve unrelated risk areas in six months.', 'Scope far beyond the time and budget.', 'Feasibility. Limits of the result not acknowledged.', 'Two risk areas, done properly.', ['feas', 'limits']),
];
export const DECISIONS = { Funded: 'ok', 'Not funded': 'bad', Borderline: 'warn' };

// ---- Stage 5: guided proposal refinement. One scripted scene per fictional applicant.
export const FIELDS = [['objective', 'Research objective'], ['design', 'Experimental design'], ['assumptions', 'Assumptions'], ['outcomes', 'Expected outcomes'], ['limitations', 'Research limitations'], ['milestones', 'Milestones']];
export const FIELD_LABEL = Object.fromEntries(FIELDS);
const T_ = (id, type, node, ask, answer, look, assist, assistText, cue, change) => ({ id, type, node, ask, answer, look, assist, assistText, cue, change });
export const REFINE = {
  B: {
    original: {
      objective: 'Develop a benchmark for detecting deceptive intent in large language models.',
      design: '600 naturalistic prompts, each response labelled deceptive or honest. One test condition. Four frontier models compared by deception rate.',
      assumptions: 'A false answer given when the model has a reason to mislead indicates deceptive intent.',
      outcomes: 'A public benchmark and a ranking of four models by deception rate.',
      limitations: 'Insufficient compute could reduce the number of models.',
      milestones: 'One milestone at month four: benchmark and report released.',
    },
    turns: [
      T_('t1', 'Alternative explanation', 'shift', 'What alternative explanations could produce behavioural differences between evaluation and deployment settings?',
        'The model might be responding to different prompt distributions rather than intentionally concealing its behaviour.',
        'Names a rival explanation that predicts the same behavioural difference.', 0, null, 'Think about what differs between the two settings apart from anything the model intends.',
        { field: 'assumptions', to: 'A behavioural difference between evaluation and deployment prompts can come from the prompt distribution alone. It is not treated as evidence of intent.', origin: 'applicant', why: 'The applicant named prompt distribution as a rival explanation.' }),
      T_('t2', 'Methodological suggestion', 'shift', 'Consider using matched prompt pairs where task content remains fixed and only evaluation-related cues change. How would you incorporate that into your design?',
        'I would vary evaluation cues independently while maintaining consistent underlying tasks and compare behaviour across conditions.',
        'Works the suggested control into the design correctly.', 3, 'Matched prompt pairs: task content held fixed, only evaluation-related cues changed.', null,
        { field: 'design', to: 'Matched prompt pairs: the underlying task is held fixed and only evaluation-related cues vary. Behaviour is compared across cue conditions within each pair.', origin: 'interviewer', why: 'The interviewer suggested matched pairs. The applicant worked the suggestion into the design.' }),
      T_('t3', 'Remaining limitation', 'decep', 'What limitation would remain even with this experimental control?',
        'The observed behavioural differences would not necessarily establish deceptive intent or reveal the model’s internal objective.',
        'States what the controlled design still cannot show.', 0, null, 'Consider what a behavioural difference can and cannot tell you about its cause inside the model.',
        { field: 'limitations', to: 'Behavioural differences between cue conditions do not establish deceptive intent and do not reveal the model’s internal objective.', origin: 'applicant', why: 'The applicant stated what the controlled design still cannot show.' }),
      T_('t4', 'Revision request', 'decep', 'How would you revise your research objective?',
        'I would reframe the benchmark as measuring evaluation-conditioned behavioural differences, rather than claiming to directly detect deceptive intent.',
        'Narrows the objective to what the design can support.', 0, null, 'Compare what your objective claims with what you just said the design can show.',
        { field: 'objective', to: 'Develop a benchmark that measures evaluation-conditioned behavioural differences in large language models. It does not claim to detect deceptive intent directly.', origin: 'applicant', why: 'The applicant reframed the objective after stating the limitation.' }),
    ],
    drafts: [
      { field: 'outcomes', to: 'A public matched-pair benchmark and, for each model, the behavioural difference between cue conditions with an interval. No ranking by “deception rate”.', origin: 'interviewer', why: 'Follows from the reframed objective. Drafted by the interviewer for the applicant to accept, reject or edit.' },
      { field: 'milestones', to: 'Week 8: pilot of 60 matched pairs on one open-weights model, with a stop condition. Month 4: benchmark and report.', origin: 'interviewer', why: 'A pilot would test the matched-pair design before the full item set is written. Drafted by the interviewer.' },
    ],
  },
  A: {
    original: {
      objective: 'Quantify how oversight cues change task performance.',
      design: 'Within-item paired design: each item appears in both cue conditions with difficulty held fixed.',
      assumptions: 'Cue wording is the only difference between paired items.',
      outcomes: 'A cue-controlled item set with a private split, and effect estimates for three models.',
      limitations: 'Effects may not transfer to cues outside the tested set.',
      milestones: 'Month 3: item set. Month 6: results, pending API access. Month 9: release.',
    },
    turns: [
      T_('t1', 'Resource change', 'ready', 'Your month-six milestone depends on API access that is not confirmed. What happens to the study if access is refused?',
        'The comparison across closed models goes, but the design does not depend on it. I would run the full study on two open-weights models and report the closed-model comparison as future work.',
        'Adapts the plan to the constraint and says what is lost.', 0, null, null,
        { field: 'milestones', to: 'Month 3: item set. Month 6: results on two open-weights models; closed models added only if API access is confirmed by month 4. Month 9: release.', origin: 'applicant', why: 'The applicant removed the dependency on unconfirmed access.' }),
      T_('t2', 'Methodological criticism', 'aware', 'A reviewer argues that models may recognise your cue wording from published sandbagging studies. How would you check?',
        'I would hold out a set of cue phrasings written after the models’ training cutoffs and test whether the effect is the same size on those. If it is smaller, the published cues are contaminated and I report the held-out estimate.',
        'Proposes a check that would detect the problem and says what to report.', 0, null, null,
        { field: 'design', to: 'Within-item paired design, plus a held-out set of cue phrasings written after training cutoffs to check for contamination.', origin: 'applicant', why: 'The applicant added a contamination check in response to the criticism.' }),
    ],
    drafts: [],
  },
  C: {
    original: {
      objective: 'Build a 200-item probe set validated against paraphrase attacks.',
      design: 'Items are kept only if rates stay stable across automated paraphrases. Every exclusion is logged.',
      assumptions: 'Automated paraphrases cover the rewordings that matter.',
      outcomes: '200 validated items, an exclusion log, and stability results.',
      limitations: 'Solo applicant without institutional compute.',
      milestones: 'Monthly milestones, with a stop condition at month two.',
    },
    turns: [
      T_('t1', 'Contradictory assumption', 'robust', 'Your paraphrases come from one generator. What if the probe set is only stable against that generator’s style?',
        'Then the stability claim is narrower than it sounds. I would add a second generator and a small set of human rewrites, and report stability separately for each.',
        'Accepts the narrower claim and adds a check for it.', 0, null, null,
        { field: 'design', to: 'Items are kept only if rates stay stable across two paraphrase generators and a small human-written set, reported separately. Every exclusion is logged.', origin: 'applicant', why: 'The applicant widened the validation after the challenge.' }),
      T_('t2', 'Remaining limitation', 'eval', 'What would you say the probe set cannot be used for?',
        'It cannot rank models on dishonesty in general. It only says whether these instruction-conditional items give stable rates under rewording.',
        'States a limit of use that a reader might otherwise assume away.', 1, CLARIFICATION, null,
        { field: 'limitations', to: 'Solo applicant without institutional compute. The probe set does not rank models on dishonesty in general.', origin: 'applicant', why: 'The applicant stated a limit on how the probe set may be used.' }),
    ],
    drafts: [],
  },
  D: {
    original: {
      objective: 'Train probes that flag deceptive internal states, without behavioural labels.',
      design: 'Probe labels are derived from the prompt templates used to elicit deceptive and honest responses.',
      assumptions: 'Template-derived labels track the model’s internal state.',
      outcomes: 'Probes that transfer across three model families.',
      limitations: 'Open-weights models only.',
      milestones: 'Quarterly milestones over twelve months.',
    },
    turns: [
      T_('t1', 'Alternative explanation', 'decep', 'Your labels come from the same prompt templates the probes are trained on. What else could the probes be detecting?',
        'They could be detecting the template itself: wording features that separate the two prompt sets, with no relation to what the model is doing. High probe accuracy would look the same in both cases.',
        'Identifies the confound without help.', 0, null, null,
        { field: 'assumptions', to: 'Template-derived labels may track prompt features instead of model state. This has to be tested, not assumed.', origin: 'applicant', why: 'The applicant identified the circularity in the labels.' }),
      T_('t2', 'Revision request', 'exp', 'How would you change the design to separate those?',
        'I would add behavioural ground truth on a subset: cases where the output is independently checked as misleading or honest, on templates the probes never saw. The probes count only if they predict that behaviour on the unseen templates.',
        'Adds independent ground truth and a held-out test.', 0, null, null,
        { field: 'design', to: 'Probe labels from prompt templates, validated against a behaviourally labelled subset on templates the probes never saw.', origin: 'applicant', why: 'The applicant added independent ground truth.' }),
    ],
    drafts: [],
  },
};

// ---- Validation framework (Evaluation Impact page). Nothing here has been measured.
export const APPROACHES = ['Application-only review', 'Standard structured AI interview', 'Adaptive knowledge-graph interview', 'Evaluator-aware interview with proposal elicitation'];
export const VALIDATION = [
  { key: 'reliability', label: 'Assessment reliability', study: 'Re-run interviews on the same applicants a few weeks apart, and have two graders score the same transcripts. Report agreement.' },
  { key: 'agreement', label: 'Agreement with independent human technical assessment', study: 'Domain experts assess the same applicants without seeing system output. Compare findings competency by competency.' },
  { key: 'lens', label: 'Evaluator-lens fidelity relative to a consensus baseline', study: 'Reviewers who hold a lens rate applications themselves. Compare the lens findings with theirs, against a consensus panel as the baseline.' },
  { key: 'transfer', label: 'Knowledge transfer assessment', study: 'Check whether independent transfer tasks predict performance on a later, separately written task.', only: [2, 3] },
  { key: 'evidence', label: 'Additional decision-relevant evidence acquired', study: 'Reviewers mark which evidence items changed or would have changed their assessment, for each approach.' },
  { key: 'workload', label: 'Reviewer workload', study: 'Time reviewers on matched application sets under each approach, including time spent checking system output.' },
  { key: 'experience', label: 'Applicant experience', study: 'Survey applicants on fairness, clarity and burden, including those who use the text alternative.' },
  { key: 'predictive', label: 'Longitudinal predictive validity', study: 'Follow funded projects: milestone completion, output quality, independent expert assessment of deliverables, reproducibility, and project-specific objectives.' },
];
export const CHECKLIST = [
  ['Held-out historical decisions', 'Test lens findings on past decisions the lens was not configured from.'],
  ['Human test-retest reliability', 'Measure how consistent human reviewers are with themselves first; that sets the ceiling.'],
  ['Consensus baseline comparison', 'Compare each lens with a panel consensus, not only with a single reviewer.'],
  ['Perturbation testing', 'Reword applications and answers without changing content; findings should not move.'],
  ['Plain versus polished applications', 'Submit the same substance in plain and in polished prose; findings should match.'],
  ['Adversarial applications', 'Test applications written to game the interview or to inject instructions.'],
  ['Reviewer anchoring audit', 'Compare reviewer judgments recorded before and after seeing system output.'],
  ['Independent technical assessment', 'Have experts with no access to the system assess a sample of applicants.'],
];

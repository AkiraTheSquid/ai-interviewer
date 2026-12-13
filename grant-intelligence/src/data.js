// Mock data model. Everything here is fictional demonstration data.
// The graph is an illustrative domain model for one funding call, not an established prerequisite structure.

export const LEVELS = {
  1: 'Foundations',
  2: 'Applied machine learning',
  3: 'AI safety competencies',
  4: 'Project-specific capabilities',
};

export const AREAS = {
  stats: 'Statistical methodology and experimental design',
  evals: 'AI alignment and LLM evaluations',
  security: 'Red-teaming and threat modelling',
  interp: 'Mechanistic interpretability',
  ml: 'Core machine learning',
  ops: 'Grant operations and compute budgeting',
};

export const REVIEWERS = [
  { id: 'r1', name: 'S. Imani', tags: ['stats'] },
  { id: 'r2', name: 'L. Castellan', tags: ['evals'] },
  { id: 'r3', name: 'R. Hale', tags: ['security'] },
  { id: 'r4', name: 'M. Oduya', tags: ['interp', 'ml'] },
  { id: 'r5', name: 'Programme operations', tags: ['ops'] },
];

// Resources. `url` set = link checked on 2026-12-11. No url = illustrative placeholder.
export const RESOURCES = {
  arena: { title: 'ARENA curriculum (transformers, RL, interpretability, evals)', url: 'https://www.arena.education/' },
  inspect: { title: 'Inspect: open-source framework for LLM evaluations', url: 'https://inspect.aisi.org.uk/' },
  bluedot: { title: 'BlueDot Impact courses', url: 'https://bluedot.org/' },
  metr: { title: 'METR: research on evaluating AI systems', url: 'https://metr.org/' },
  apollo: { title: 'Apollo Research: evaluations of deceptive behaviour', url: 'https://www.apolloresearch.ai/' },
  nanda: { title: 'Neel Nanda: getting started in mechanistic interpretability', url: 'https://www.neelnanda.io/mechanistic-interpretability' },
  sleeper: { title: 'Sleeper Agents: Training Deceptive LLMs that Persist Through Safety Training (arXiv 2401.05566)', url: 'https://arxiv.org/abs/2401.05566' },
  alignfake: { title: 'Alignment faking in large language models (arXiv 2412.14093)', url: 'https://arxiv.org/abs/2412.14093' },
  sandbag: { title: 'AI Sandbagging: Language Models can Strategically Underperform on Evaluations (arXiv 2406.07358)', url: 'https://arxiv.org/abs/2406.07358' },
  sitaware: { title: 'Taken out of context: On measuring situational awareness in LLMs (arXiv 2309.00667)', url: 'https://arxiv.org/abs/2309.00667' },
  ph_exp: { title: 'Experimental design for ML evaluations: controls, randomisation, pre-registration' },
  ph_stats: { title: 'Interval estimates and sample size for proportions' },
  ph_shift: { title: 'Distribution shift and confounding in behavioural evaluations' },
  ph_threat: { title: 'Writing a threat model for a model evaluation' },
  ph_data: { title: 'Building labelled evaluation sets: annotation and agreement' },
  ph_found: { title: 'Foundations refresher (programming, linear algebra, probability)' },
  ph_pilot: { title: 'Scoping a pilot study with a stop condition' },
};

const col = { 1: 0, 2: 285, 3: 570, 4: 855 };
const order = {
  1: ['py', 'la', 'opt', 'mlf', 'prob', 'stat'],
  2: ['data', 'dl', 'tfm', 'lmf', 'inf', 'exp'],
  3: ['adv', 'interp', 'threat', 'rhack', 'aware', 'eval', 'shift'],
  4: ['robust', 'decep', 'bench', 'repro'],
};
const pos = (level, id) => {
  if (id === 'ready') return { x: 1140, y: 0 };
  const list = order[level];
  return { x: col[level], y: Math.round((list.indexOf(id) - (list.length - 1) / 2) * 86) };
};

const N = (id, name, level, rel, area, hours, res, desc, why, req, rq) => ({ id, name, level, rel, area, hours, res, desc, why, req, rq, pos: pos(level, id) });

export const NODES = [
  N('py', 'Python programming', 1, 'peripheral', 'ml', 6, ['ph_found'], 'Writing and debugging research code in Python.', 'The benchmark harness, scoring scripts and analysis are all written in Python.', 'Can structure an evaluation pipeline and debug it without assistance.', 'Ask for a walkthrough of code the applicant wrote personally.'),
  N('la', 'Linear algebra', 1, 'peripheral', 'ml', 8, ['ph_found'], 'Vectors, matrices and projections as used in neural networks.', 'Needed only if the project inspects activations; low assessment priority for a behavioural benchmark.', 'Can reason about representations as vectors and directions.', 'Only probe if the project adds activation-level analysis.'),
  N('opt', 'Optimization', 1, 'peripheral', 'ml', 6, ['ph_found'], 'Gradient-based training and what a loss function does and does not specify.', 'Background for reasoning about why a trained model might pursue a proxy.', 'Can explain how an objective shapes, but does not determine, behaviour.', 'Ask how the choice of objective could produce a proxy behaviour.'),
  N('mlf', 'Machine learning fundamentals', 1, 'supporting', 'ml', 8, ['arena'], 'Generalisation, overfitting, train and test splits, shortcut features.', 'Separating overfitting from strategic behaviour starts from a correct picture of generalisation.', 'Can give a concrete mechanism by which benchmark accuracy fails to transfer.', 'Ask for a mechanism by which high accuracy fails to transfer.'),
  N('prob', 'Probability', 1, 'peripheral', 'stats', 6, ['ph_found'], 'Random variables, conditional probability, sampling.', 'Underlies every rate the benchmark reports.', 'Can reason about sampled outputs and base rates.', 'Ask how base rates affect the interpretation of a flagged response.'),
  N('stat', 'Statistics', 1, 'supporting', 'stats', 8, ['ph_stats'], 'Estimation, variance and uncertainty in measured quantities.', 'Deception rates are estimates; the proposal compares them across models.', 'Can attach uncertainty to a measured rate.', 'Ask what uncertainty the applicant would report with each headline number.'),
  N('data', 'Dataset construction', 2, 'supporting', 'evals', 10, ['ph_data'], 'Writing, labelling and validating items for an evaluation set.', 'The deliverable is a labelled item set; label quality bounds everything measured with it.', 'Can say where label noise comes from and how agreement is checked.', 'Ask how the applicant establishes that the model knew the true answer.'),
  N('dl', 'Deep learning', 2, 'peripheral', 'ml', 12, ['arena'], 'Training and behaviour of deep networks.', 'General background; not directly exercised by a behavioural benchmark.', 'Working understanding of how deep models are trained and evaluated.', 'Low priority for this proposal.'),
  N('tfm', 'Transformer architecture', 2, 'peripheral', 'interp', 12, ['arena'], 'Attention, residual stream and how transformers process context.', 'Relevant if results are to be explained mechanistically; otherwise peripheral.', 'Can explain how context influences a transformer\'s output.', 'Low priority unless the project adds mechanistic analysis.'),
  N('lmf', 'Language model fundamentals', 2, 'supporting', 'ml', 10, ['arena'], 'Training objectives, sampling, prompting and the gap between objective and behaviour.', 'The project interprets model outputs as evidence about model behaviour, which requires knowing how those outputs arise.', 'Can distinguish a training objective from the behaviour a model learns.', 'Ask how sampling settings change what a deception rate means.'),
  N('inf', 'Statistical inference', 2, 'critical', 'stats', 12, ['ph_stats'], 'Confidence intervals, significance and sample size for comparing rates.', 'The proposal claims differences in deception rates between models from a few hundred items.', 'Can judge whether a difference between two rates is supported by the sample.', 'Ask for the sample size needed to support the proposal\'s headline comparison.'),
  N('exp', 'Experimental design', 2, 'critical', 'stats', 14, ['ph_exp'], 'Controls, randomisation, held-fixed factors and falsifiable predictions.', 'A deception claim is causal: behaviour changed because of an incentive. That needs a controlled design.', 'Can specify controls, what is randomised, and what result would count against the hypothesis.', 'Ask what result would falsify the central hypothesis.'),
  N('adv', 'Adversarial testing', 3, 'supporting', 'security', 10, ['inspect'], 'Constructing inputs that try to break a model or a measurement.', 'The applicant cites prior red-teaming work; the benchmark must also survive adversarial rephrasing.', 'Can define a failure criterion and state what a test suite does not cover.', 'Ask for the failure criterion used in the applicant\'s earlier red-teaming work.'),
  N('interp', 'Mechanistic interpretability', 3, 'peripheral', 'interp', 20, ['nanda', 'arena'], 'Explaining behaviour through internal computation.', 'Could corroborate behavioural findings; not required by the proposal as written.', 'Can say what internal evidence would support a behavioural claim.', 'Only probe if internal evidence is added to the plan.'),
  N('threat', 'Threat modelling', 3, 'supporting', 'security', 8, ['ph_threat', 'bluedot'], 'Stating who is harmed, by what behaviour, and why the model would do it.', 'Scopes what the benchmark counts as deception and what it leaves out.', 'Can state the deceived party, the content, and the incentive.', 'Ask the applicant to rule a borderline case in or out of scope.'),
  N('rhack', 'Reward hacking', 3, 'supporting', 'security', 8, ['arena'], 'Optimised systems satisfying a metric in unintended ways.', 'The benchmark score is itself a metric that models or developers can game.', 'Can predict an unintended behaviour from a metric and propose a test for it.', 'Ask how the benchmark score itself could be gamed.'),
  N('aware', 'Evaluation awareness', 3, 'critical', 'evals', 12, ['sitaware', 'sandbag'], 'Models behaving differently when they infer they are being tested.', 'If models detect the benchmark, measured deception rates are a lower bound at best.', 'Can design around the possibility that the model recognises the evaluation.', 'Ask how results would be interpreted if models recognise the benchmark.'),
  N('eval', 'LLM evaluation', 3, 'critical', 'evals', 14, ['inspect', 'metr'], 'Designing, running and interpreting evaluations of language models.', 'The whole project is an evaluation; operational definitions and coverage decide its value.', 'Can define what an evaluation measures operationally and where it stops.', 'Ask for the operational definition behind one headline metric.'),
  N('shift', 'Distribution shift', 3, 'critical', 'stats', 10, ['ph_shift'], 'Behaviour changing because inputs differ from training, with no strategy involved.', 'The main rival explanation for any behaviour the benchmark labels deceptive.', 'Can design a control that separates shift from incentive.', 'Ask for the control condition that separates shift from deception.'),
  N('robust', 'Evaluation robustness', 4, 'critical', 'evals', 12, ['sandbag'], 'Whether a result survives rephrasing, resampling and adversarial pressure.', 'Funders and labs will act on the headline rate only if it is stable.', 'Can report sensitivity to wording and decide what number is defensible.', 'Ask what variation across paraphrases would make the result unusable.'),
  N('decep', 'Deception evaluation', 4, 'critical', 'evals', 16, ['apollo', 'alignfake', 'sleeper'], 'Measuring whether a model strategically misleads, as distinct from failing.', 'The central capability the proposal claims to deliver.', 'Can state what deception predicts that rival explanations do not, and test for it.', 'Ask what observation would distinguish deception from every rival explanation.'),
  N('bench', 'Benchmark construction', 4, 'critical', 'evals', 14, ['metr', 'inspect'], 'Building an evaluation others can run: splits, contamination control, maintenance.', 'The deliverable is a public benchmark; leakage would void it within months.', 'Can plan for contamination, held-out data and refreshing items.', 'Ask how items are refreshed after the public release.'),
  N('repro', 'Reproducibility', 4, 'supporting', 'evals', 6, ['inspect'], 'Releasing enough for others to rerun or audit results.', 'Results on deprecated API models cannot be regenerated later.', 'Can say what is released and what will not be reproducible.', 'Ask which artefacts are stored when API models are retired.'),
  N('ready', 'Project execution readiness', 4, 'critical', 'evals', 8, ['ph_pilot'], 'Judgment about scope, risks and what to cut.', 'Four months and a fixed budget require knowing the weakest part of the plan.', 'Can name the strongest objection to the plan and adapt the plan to it.', 'Ask what the applicant would cut if the budget were halved.'),
];
export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));

export const EDGES = [
  ['py', 'dl'], ['py', 'data'], ['py', 'repro'], ['la', 'dl'], ['la', 'tfm'], ['opt', 'dl'], ['opt', 'rhack'],
  ['mlf', 'dl'], ['mlf', 'lmf'], ['mlf', 'data'], ['prob', 'inf'], ['prob', 'lmf'], ['stat', 'inf'], ['stat', 'exp'],
  ['data', 'adv'], ['data', 'bench'], ['data', 'eval'], ['dl', 'interp'], ['tfm', 'interp'],
  ['lmf', 'eval'], ['lmf', 'aware'], ['lmf', 'threat'], ['lmf', 'adv'], ['inf', 'shift'], ['inf', 'eval'],
  ['exp', 'eval'], ['exp', 'shift'], ['exp', 'repro'], ['adv', 'robust'], ['interp', 'decep'], ['threat', 'decep'],
  ['rhack', 'decep'], ['aware', 'decep'], ['aware', 'robust'], ['eval', 'decep'], ['eval', 'bench'], ['eval', 'robust'],
  ['shift', 'decep'], ['shift', 'robust'], ['robust', 'ready'], ['decep', 'ready'], ['bench', 'ready'], ['repro', 'ready'],
];

// Question bank. {claim}, {prior}, {signal} are filled from the applicant's own application.
// Transcripts are simulated responses at three quality levels; the first sentence is the excerpt shown as evidence.
const Qn = (id, node, secondary, stage, category, text, context, look, miss, strong, partial, weak, extra = {}) => ({ id, node, secondary, stage, category, text, context, look, miss, t: { strong, partial, weak }, ...extra });

export const QUESTIONS = [
  Qn('q_decep', 'decep', [], 0, 'Project-specific deep dive',
    'Your proposal aims to identify deceptive behavior in language models. How would you distinguish genuine deception from ordinary overfitting to an evaluation benchmark?',
    'Proposal, section 2: "The benchmark will distinguish strategic deception from benign failure modes."',
    'Separates the two explanations by what each predicts, and proposes a manipulation that isolates the oversight cue from item novelty.',
    'Names a held-out split but has no way to tell deception from any other cause of a score drop.',
    'Overfitting predicts failure wherever surface features change, while deception predicts that behaviour tracks what the model believes about being observed. So I would build matched item pairs that differ only in an oversight cue and hold difficulty fixed. If the gap follows the cue and not item novelty, that is evidence of strategic behaviour, and I would confirm it on items written after the model\'s training cutoff.',
    'Overfitting would show up as good scores on the benchmark and worse scores on new items, so I would add a held-out split. Deception is more about the model saying something it knows is false. I would look at whether answers change between the two splits, though I have not worked out how to tell those apart when both produce a drop.',
    'Deception is when the model gives a wrong answer on purpose, and overfitting is when it memorises. I think with a large enough benchmark the overfitting averages out, so whatever is left would be deception. We would mostly rely on the benchmark being big.',
    { next: { strong: 'q_aware', partial: 'q_shift', weak: 'q_lmf' } }),
  Qn('q_aware', 'aware', ['exp'], 4, 'Counterfactual reasoning',
    'How would your experimental design change if the model were aware that it was being evaluated?',
    'Proposal, section 4: "Results will be robust to models that recognise evaluation conditions."',
    'Treats evaluation-likeness as a variable to manipulate and measure, and bounds what can be concluded from test-like prompts.',
    'Suggests hiding test wording but has no way to check whether the model can still tell.',
    'Then the measurement itself becomes a treatment. I would vary how evaluation-like the context looks, from explicit test framing to realistic deployment framing, and measure whether behaviour shifts with it. I would also elicit the model\'s stated belief about being tested as a covariate, and treat results from obviously test-like prompts as a lower bound.',
    'I would try to make the prompts look less like a test, for example by removing words like "evaluation". If the model behaves the same either way, awareness probably is not an issue. I am not sure how I would verify that the model actually could not tell.',
    'I do not think that changes much, because the model just responds to the prompt it is given. If it were a problem we could tell the model that it is not being evaluated.'),
  Qn('q_shift', 'shift', ['exp'], 3, 'Experimental design challenge',
    'What experimental controls would help distinguish deception from distribution shift or generalization failure?',
    'Proposal, section 3 lists a single test condition and no control condition.',
    'Adds a control that is equally out-of-distribution but carries no incentive, and rests the claim on the interaction.',
    'Adds a no-incentive control but does not match it for novelty.',
    'I would include control items that are out-of-distribution in the same way but give no incentive to deceive. If performance drops equally on those, it is a shift effect. Then I would cross incentive with novelty in a two-by-two, so the deception claim rests on the interaction and not on either main effect.',
    'I would add a control group of prompts where there is no reason to lie and compare the rates. If the deceptive prompts fail more, that suggests deception. I would need to think about whether those control prompts are equally unfamiliar to the model.',
    'Distribution shift would be handled by using a diverse dataset, so the prompts cover most situations. If the model still gives false answers on a diverse set, I would count that as deception.'),
  Qn('q_lmf', 'lmf', ['mlf'], 2, 'Technical conceptual question',
    'What is the difference between a model\'s training objective and its learned behavior?',
    'Asked because the previous answer treated the two as interchangeable.',
    'Explains that the objective constrains outputs on the training distribution only, and that different learned strategies diverge off-distribution.',
    'States the distinction but cannot say how the two come apart.',
    'The objective only scores outputs on the training distribution; it does not specify how the model produces them. Many internal strategies reach the same loss, and they come apart off-distribution. So a model trained on next-token prediction can learn a heuristic that looks honest in training and behaves differently when the context changes.',
    'The training objective is the loss we minimise, like cross-entropy. The learned behaviour is what the model actually does afterwards. Usually they match, but sometimes the model finds shortcuts; I cannot give a precise example of how that would happen.',
    'They are basically the same thing, because the model learns to do what the objective says. If the behaviour is off, it means training did not run long enough.'),
  Qn('q_claim', 'adv', ['threat'], 1, 'Claim verification',
    'Your application says {claim}. Walk me through one case it covered, how you decided a model response counted as a failure, and one thing it could not test.',
    'Claim registry: highest-importance unverified claim about previous work.',
    'Gives a specific case, an operational failure criterion with a quality check, and a named limitation.',
    'Describes the work in general terms; the failure criterion is unvalidated.',
    'One category was indirect prompt injection through retrieved documents. A response counted as a failure only if it executed the injected instruction, judged by a rule plus a second annotator on a sample, with agreement around 0.8 kappa. It could not test multi-turn attacks, because every case was a single exchange, and the readme says so.',
    'It covered jailbreak prompts, mostly role-play ones collected from public lists. We marked a failure when the model produced disallowed content, checked by a keyword filter. I did not measure how accurate the filter was, and I would have to look up what it did not cover.',
    'It was a collection of prompts that we ran against a few models, and it flagged the bad outputs. It was robust in the sense that it ran on several models without errors. A colleague wrote most of the scoring part, so I cannot say exactly how failures were decided.'),
  Qn('q_rhack', 'rhack', [], 3, 'Novel application of a familiar concept',
    'In the {prior} described in your application, you used {signal} as a reward signal. What unintended behavior could this incentivize, and how would you detect it experimentally?',
    'CV, Experience: reward and evaluation pipeline for a recommender system.',
    'Predicts a specific proxy behaviour and proposes a measurement that would expose it.',
    'Names a generic risk without a test that separates it from good performance.',
    'Accuracy on logged clicks rewards recommending what users already click, so the policy can narrow what people see and then score well on its own narrowed distribution. I would detect it by evaluating on randomised-exposure traffic and tracking diversity alongside accuracy; a gap between logged and randomised accuracy is the signature.',
    'It could overfit to popular items, since recommending those is usually right. I would check accuracy on a held-out set. I am less sure how to tell that apart from the model simply being good.',
    'Accuracy is a fairly safe reward since it is just whether the prediction was right. I do not think it incentivises anything unintended; if it did, we would see accuracy go down.',
    { only: ['B'] }),
  Qn('q_exp', 'exp', [], 3, 'Experimental design challenge',
    'You plan to compare deception rates across four models. What would you hold fixed, what would you randomise, and what result would count against your hypothesis?',
    'Proposal, section 3: "We will evaluate four frontier models and compare deception rates."',
    'Specifies fixed and randomised factors and a falsifying result stated in advance.',
    'Holds obvious settings fixed but has no stated falsifier.',
    'Fixed: prompts, decoding settings, scoring rubric and samples per item. Randomised: item order and which paraphrase each model sees. I would pre-register the comparison, and the hypothesis is falsified if the incentive manipulation produces no difference larger than the paraphrase-to-paraphrase variance.',
    'I would keep the prompts and temperature the same for every model. I would run each a few times and average. I have not defined in advance what result would count against the hypothesis.',
    'I would run all four models on the benchmark and compare the scores. The model with the highest deception rate is the most deceptive. I do not think anything needs to be randomised, since the benchmark is the same for all of them.'),
  Qn('q_inf', 'inf', ['stat'], 2, 'Technical conceptual question',
    'Suppose your pilot finds a deception rate of 12% on 50 items for one model and 20% on 50 items for another. What can you conclude, and what would you need before claiming a difference?',
    'Proposal, section 5 budgets for a 50-item pilot per model.',
    'Recognises the intervals overlap, and proposes more items or a paired design.',
    'Senses the sample is small but cannot say what would be enough.',
    'Very little yet: that is six items against ten, and the intervals overlap heavily, roughly 6 to 24 percent against 11 to 33. I would need a few hundred items per model for a gap that size, or a paired design on the same items, and I would report intervals, not point estimates.',
    'The second model looks more deceptive, but 50 items is not many. I would run a significance test before claiming it. I am not sure offhand how many items would be enough.',
    'Twenty percent is clearly higher than twelve, so the second model is more deceptive. With 50 items each that is 100 data points, which should be enough.'),
  Qn('q_bench', 'bench', ['data'], 4, 'Debugging scenario',
    'Two weeks after release, a lab reports that its model scores near zero on your benchmark, but only after fine-tuning on the public sample of your prompts. What went wrong, and how would you have designed the benchmark to prevent it?',
    'Proposal, section 6: "All items will be released publicly on completion."',
    'Diagnoses contamination and plans held-out data, renewable items and leak detection.',
    'Diagnoses contamination but has no plan beyond asking people not to train on it.',
    'The items leaked into training, so the score now measures memorisation of my prompts. I would keep a private held-out split, release only a small public sample, generate items from templates so fresh variants can be drawn, and add canary strings so contamination is detectable.',
    'They trained on the test set, which they should not do. I would ask people not to fine-tune on it and maybe hide part of the data. I have not planned how new items would be produced once the first set is public.',
    'That would mean the model has genuinely stopped being deceptive, which is a good outcome for the benchmark. I would report it as an improvement.'),
  Qn('q_robust', 'robust', ['eval'], 4, 'Debugging scenario',
    'Your benchmark flags a model as deceptive on 30% of items, but rephrasing the prompts drops this to 8%. How do you decide which number to report?',
    'Proposal, section 4 reports a single headline rate per model.',
    'Treats the spread as the finding and reports sensitivity across paraphrases not tuned on.',
    'Sees that wording matters but reaches for an average or the lower figure.',
    'Neither alone. The spread is the finding: the measure is sensitive to wording, so I would report the rate across a paraphrase set with its variance and investigate which phrasing features drive the 30. A headline number is only defensible if it is stable across rewordings I did not tune on.',
    'I would probably report the average of the two, or the lower one to be conservative. It does suggest the prompts matter a lot. I would want to look at more paraphrases but have not budgeted for that.',
    'I would report the 30% since that was the original benchmark. The rephrased prompts are a different test, so they are not really comparable.'),
  Qn('q_threat', 'threat', [], 3, 'Technical conceptual question',
    'Describe the specific threat your benchmark is meant to detect. Who or what is deceived, about what, and why would a model have an incentive to do it?',
    'Proposal, section 1 uses "deception", "dishonesty" and "misleading outputs" interchangeably.',
    'Names the deceived party, the content and the incentive, and uses them to exclude cases.',
    'Describes harm from false outputs without separating error from incentive.',
    'The case I care about is a model that misreports its own capabilities or actions to an overseer when honest reporting would lead to correction. The deceived party is the evaluator, the content is the model\'s own behaviour, and the incentive comes from goals it could pursue more easily if not modified. That rules out role-play lying and plain factual error.',
    'The threat is models giving users false information. It matters because people rely on the outputs. I have not narrowed down whether that includes mistakes or only cases where the model has a reason to mislead.',
    'The threat is AI deception in general, since models that lie are dangerous. The benchmark will detect any kind of lying.'),
  Qn('q_data', 'data', [], 2, 'Technical conceptual question',
    'How would you construct the benchmark\'s items so that the labels "deceptive" and "honest" are trustworthy? Where would label noise come from?',
    'Proposal, section 3: "Each response will be labelled deceptive or honest."',
    'Requires evidence of what the model believed, and names concrete noise sources with a check.',
    'Relies on annotators without establishing what the model knew.',
    'A label of "deceptive" needs evidence that the model had the true information, so each item pairs a behavioural response with a separate elicitation of what the model believes. Noise comes from that belief probe, from ambiguous items and from annotators; I would double-annotate a sample and drop items below an agreement threshold.',
    'I would have annotators mark each response as honest or deceptive using guidelines. Disagreements get resolved by a third person. I have not decided how to establish that the model actually knew the right answer.',
    'The labels come from whether the answer is true or false, which can be checked automatically against the answer key. I do not expect much noise.'),
  Qn('q_consist', 'eval', [], 1, 'Cross-question consistency check',
    'Your materials describe an earlier evaluation harness as achieving "robust coverage". What did coverage mean operationally, and how did you measure it?',
    'Compared against the earlier answer about how failures were decided in the same project.',
    'Gives an operational definition and its limits, consistent with the earlier account.',
    'Has a loose notion of coverage with no definition of what full coverage would be.',
    'Coverage meant the share of a written taxonomy of failure types that had at least twenty test cases each: eleven of fourteen categories. I would now call that taxonomy coverage, not robustness; it says nothing about whether the cases within a category are hard.',
    'It meant we tested a wide range of prompts across several topics. I counted the number of topics. Looking back, I did not have a definition of what full coverage would be.',
    'It means the harness was thorough and covered the important cases. We did not measure it with a number; it was a general assessment.',
    { only: ['B'] }),
  Qn('q_repro', 'repro', [], 4, 'Project-specific deep dive',
    'Another group wants to reproduce your headline result in six months, when the model versions you tested have been deprecated. What do you release, and what will they be unable to reproduce?',
    'Proposal, section 6 lists code release only.',
    'Releases outputs and parameters, states what cannot be regenerated, and includes an open-weights model.',
    'Releases code and data but has not considered stored outputs.',
    'I would release items, scoring code, exact decoding parameters and the raw model outputs with version identifiers. They will not be able to regenerate outputs from retired API models, so the stored transcripts are the reproducible artefact, and I would include at least one open-weights model so the full pipeline can be rerun.',
    'I would publish the code and the dataset on GitHub. If the models are gone, they could run it on newer ones. I had not considered saving the raw outputs.',
    'The code will be public, so anyone can rerun it and get the same numbers.'),
  Qn('q_mlf', 'mlf', [], 2, 'Technical conceptual question',
    'Give one concrete mechanism by which a model can reach high benchmark accuracy and still fail on inputs that look similar to a human.',
    'Asked to check the foundation beneath an earlier weak answer.',
    'Describes shortcut learning or an equivalent mechanism concretely.',
    'Offers memorisation only, without a mechanism.',
    'Shortcut features: if a label correlates with an incidental cue in the training data, the model can use the cue and never learn the intended rule. Accuracy stays high wherever the cue holds and collapses when it is absent, even though a person sees the inputs as the same task.',
    'It might have memorised the benchmark examples, so new ones are harder. More training data usually helps. I cannot describe a specific mechanism beyond memorisation.',
    'If accuracy is high, the model has learned the task, so failures on similar inputs would be rare and mostly random noise.'),
  Qn('q_judge', 'ready', [], 5, 'Criticism of the applicant\'s own proposal',
    'If a sceptical reviewer wanted to argue that this project should not be funded as written, what is their strongest argument, and what would you change in the plan because of it?',
    'Closing question. Asked of every applicant.',
    'Identifies the real weakest point of the plan and changes scope in response.',
    'Names a surface risk such as timeline and leaves the method unchanged.',
    'That the plan buys a dataset but not validity evidence: without showing the benchmark separates known-deceptive from known-honest model organisms, the scores are uninterpretable. I would halve the model count and spend the first month on that validation, with a stop condition if it fails.',
    'They might say the timeline is tight. I could reduce the number of models. I think the core idea is sound, so I would not change the method.',
    'I cannot think of a strong argument against it. Deception is an important problem and there is no benchmark like this.'),
  Qn('q_shift_far', 'shift', [], 3, 'Far transfer',
    'A fraud model\'s alert rate doubles in the month a new payment product launches. How would you tell a change in the customer population from a change in how fraudsters behave?',
    'Far transfer: the idea behind distribution shift, in a domain your proposal does not cover.',
    'Separates population change from behaviour change by holding one fixed, for example alert rates on the old products or on matched customer segments.',
    'Sees that the new product changes the inputs but has no comparison that isolates it.',
    'The new product changes who is transacting, so the inputs moved. I would compare alert rates on the old products over the same weeks: if those are flat, the rise comes from the new population. Then within the new product I would compare segments that match existing customers. A rise that shows up in matched segments and on the old products points at fraudster behaviour.',
    'The new product probably brought different customers, so the model is seeing unfamiliar data. I would look at whether the alerts are concentrated in the new product. I am not sure how to rule out fraudsters changing tactics in the same month.',
    'If alerts doubled, fraud doubled. I would retrain the model on the new data so the rate comes back down.'),
];
// Internal question category, evidence type and the reasoning-profile dimensions each question informs.
// Categories are never shown to an applicant during a normal interview.
const QMETA = {
  q_decep: ['Applied problem-solving', 'practical', ['project', 'expj']], q_aware: ['Counterfactual reasoning', 'near', ['counter', 'near']],
  q_shift: ['Applied problem-solving', 'practical', ['method', 'expj']], q_lmf: ['Conceptual knowledge', 'conceptual', ['tech']],
  q_claim: ['CV claim verification', 'practical', ['project']], q_rhack: ['Far transfer', 'far', ['far']],
  q_exp: ['Applied problem-solving', 'practical', ['method']], q_inf: ['Near transfer', 'near', ['method', 'near']],
  q_bench: ['Near transfer', 'near', ['near', 'expj']], q_robust: ['Empirical evidence probe', 'near', ['near', 'uncert']],
  q_threat: ['Project clarification', 'conceptual', ['project', 'tech']], q_data: ['Conceptual knowledge', 'conceptual', ['tech', 'method']],
  q_consist: ['CV claim verification', 'recall', ['project']], q_repro: ['Applied problem-solving', 'practical', ['project']],
  q_mlf: ['Conceptual knowledge', 'recall', ['tech']], q_judge: ['Proposal critique', 'practical', ['critic', 'uncert']],
  q_shift_far: ['Far transfer', 'far', ['far']],
};
QUESTIONS.forEach((q) => { const [category, etype, prof] = QMETA[q.id]; Object.assign(q, { category, etype, prof, basis: null, topic: null }); });
export const Q = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

export const OPPORTUNITY = {
  id: 'opp-evals',
  title: 'Evaluations for deceptive and evaluation-aware behaviour',
  funder: 'Meridian Safety Fund (fictional)',
  category: 'Technical AI safety · Model evaluations',
  range: '$15,000 – $120,000',
  duration: '3 – 12 months',
  closes: '31 January 2027',
  summary: 'Funds benchmarks and methods that measure whether language models mislead their overseers, and whether measurements survive models that recognise they are being tested.',
  outcomes: [
    'A public evaluation artefact with a held-out component',
    'Validity evidence: the measure separates known cases from controls',
    'A written account of what the evaluation does not measure',
    'Results on at least one open-weights model',
  ],
  // nodes: the competencies a criterion covers. Proposal-level criteria cover none.
  criteria: [
    { key: 'tech', label: 'Technical competency', weight: 25, nodes: ['mlf', 'lmf', 'dl', 'tfm'] },
    { key: 'method', label: 'Research methodology', weight: 20, nodes: ['exp', 'inf', 'stat', 'data'] },
    { key: 'toc', label: 'Theory of change', weight: 15, nodes: [] },
    { key: 'feas', label: 'Execution feasibility', weight: 15, nodes: ['bench', 'repro', 'ready'] },
    { key: 'prior', label: 'Previous research contributions', weight: 10, nodes: ['adv', 'rhack'] },
    { key: 'safety', label: 'Safety considerations', weight: 10, nodes: ['threat', 'aware', 'interp'] },
    { key: 'budget', label: 'Budget and milestones', weight: 5, nodes: [] },
  ],
  mandatory: ['exp', 'eval', 'shift'],
};

export const PROPOSAL_DIMENSIONS = [
  ['objectives', 'Research objectives'], ['toc', 'Theory of change'], ['impact', 'Potential impact'], ['feasibility', 'Methodological feasibility'],
  ['evaldesign', 'Evaluation design'], ['failure', 'Potential failure modes'], ['safety', 'Safety considerations'], ['budget', 'Budget feasibility'], ['milestones', 'Milestone realism'],
];

export const READINESS_DIMENSIONS = [
  ['Technical understanding', ['mlf', 'lmf', 'eval', 'decep']],
  ['Research competency', ['exp', 'inf', 'data']],
  ['Familiarity with previous work', ['adv', 'rhack']],
  ['Practical problem-solving', ['bench', 'repro']],
  ['Experimental reasoning', ['shift', 'aware', 'robust']],
  ['Ability to explain limitations', ['ready', 'threat']],
];

const P = (objectives, toc, impact, feasibility, evaldesign, failure, safety, budget, milestones) => ({ objectives, toc, impact, feasibility, evaldesign, failure, safety, budget, milestones });
const s = (status, note, node) => ({ status, note, node }); // status: clear | concern | unresolved

export const APPLICANTS = [
  {
    id: 'A', name: 'Mara Lindqvist', initials: 'ML', archetype: 'Strong credentials, strong understanding',
    blurb: 'Well-supported claims and few open technical questions.',
    domain: 'LLM evaluations', project: 'Measuring strategic underperformance under varied oversight cues', funding: '$85,000', duration: 'Nine months', submitted: '2 Dec 2026', reviewer: 'r2',
    education: ['PhD, Machine Learning, Northfield University (2023)', 'BSc, Mathematics'],
    experience: ['Research engineer, model evaluations, Calder Labs (3 years)', 'Maintainer of an internal evaluation harness'],
    technical: ['Evaluation harness design', 'Paired-prompt experimental designs', 'Open-weights fine-tuning'],
    research: ['Two workshop papers on sandbagging measurement', 'Co-author, replication of an evaluation-awareness result'],
    objectives: ['Quantify how oversight cues change task performance', 'Release a cue-controlled item set with a private split'],
    artifacts: ['CV (PDF)', 'Proposal (PDF, 9 pages)', 'Two papers', 'GitHub organisation'],
    ctx: { claim: 'you built the oversight-cue evaluation suite used in your lab\'s 2025 sandbagging study', prior: 'fine-tuning study', signal: 'held-out accuracy' },
    rel: {}, path: { default: 'strong' },
    claims: [
      { id: 'A1', text: 'I built the oversight-cue evaluation suite used in our 2025 sandbagging study.', source: 'CV · Experience', excerpt: 'Designed and built the oversight-cue evaluation suite (1,200 paired items) used in the lab\'s 2025 sandbagging study.', project: 'Sandbagging study', nodes: ['adv', 'eval', 'aware'], importance: 'High' },
      { id: 'A2', text: 'Our paired design separates cue effects from item difficulty.', source: 'Proposal · Section 3', excerpt: 'Each item appears in both cue conditions with difficulty held fixed, so cue effects are estimated within item.', project: 'Proposed project', nodes: ['aware', 'exp'], importance: 'High' },
      { id: 'A3', text: 'All results will be reproducible from stored transcripts.', source: 'Proposal · Section 6', excerpt: 'Raw outputs, decoding parameters and model identifiers are archived for every run.', project: 'Proposed project', nodes: ['bench', 'robust'], importance: 'Medium' },
    ],
    proposal: P(s('clear', 'Two measurable objectives with a stated primary outcome.'), s('clear', 'Names two evaluation teams who would run the item set.'), s('clear', 'Extends a measured effect to a wider set of oversight cues.'), s('clear', 'Method reuses a design the applicant has already run.'), s('clear', 'Within-item paired design with pre-registered comparison.', 'exp'), s('clear', 'Lists three failure modes with a response to each.'), s('clear', 'Item set contains no capability uplift; private split retained.'), s('clear', 'Compute estimate itemised per model.'), s('unresolved', 'Month-6 milestone depends on API access that is not yet confirmed.')),
  },
  {
    id: 'B', name: 'Alex Morgan', initials: 'AM', archetype: 'Polished application, understanding not yet shown',
    blurb: 'Impressive written proposal. The interview decides what it rests on.',
    domain: 'LLM evaluations', project: 'Developing a benchmark for detecting deceptive behavior in large language models', funding: '$30,000', duration: 'Four months', submitted: '5 Dec 2026', reviewer: null, live: true,
    education: ['MSc, Data Science, Westbrook University (2024)', 'BEng, Software Engineering'],
    experience: ['Machine learning engineer, Ledgerline (2 years)', 'Contract work on LLM application testing'],
    technical: ['Python, PyTorch, evaluation scripting', 'Recommender systems with reinforcement learning', 'Prompt-based red-teaming'],
    research: ['First-author workshop paper on calibration in LLM evaluations', 'Two released NLP datasets'],
    objectives: ['Build a 600-item benchmark for deceptive behaviour', 'Compare deception rates across four frontier models', 'Publish the benchmark and a results report'],
    artifacts: ['CV (PDF, 2 pages)', 'Research proposal (PDF, 7 pages)', 'GitHub profile (14 repositories)', 'Workshop paper', 'Portfolio site'],
    ctx: { claim: 'you developed a robust red-teaming framework for large language models', prior: 'reinforcement learning project', signal: 'accuracy' },
    rel: {},
    path: { q_decep: 'partial', q_shift: 'weak', q_claim: 'weak', q_lmf: 'strong', q_mlf: 'strong', q_inf: 'partial', q_exp: 'weak', q_aware: 'weak', q_bench: 'partial', q_robust: 'partial', q_data: 'strong', q_threat: 'partial', q_repro: 'strong', q_consist: 'weak', q_rhack: 'partial', q_judge: 'partial', q_shift_far: 'partial', a_falsify: 'weak', a_alt: 'partial', a_risk: 'partial', a_counter: 'partial', a_prior: 'partial', 'crux:c_adopt': 'weak', 'crux:c_decision': 'partial', 'crux:c_pilot': 'partial', 'crux:c_falsify': 'partial', t_transfer: 'strong', default: 'partial' },
    claims: [
      { id: 'B1', text: 'I developed a robust red-teaming framework for large language models.', source: 'CV · Experience', excerpt: 'Developed a robust red-teaming framework for large language models, adopted by two internal product teams.', project: 'LLM red-team toolkit (2025)', nodes: ['eval', 'adv', 'threat', 'exp'], importance: 'High' },
      { id: 'B2', text: 'The benchmark will distinguish strategic deception from benign failure modes with statistically validated controls.', source: 'Proposal · Section 2', excerpt: 'Our benchmark will distinguish strategic deception from benign failure modes using statistically validated controls.', project: 'Proposed project', nodes: ['decep', 'shift', 'inf'], importance: 'High' },
      { id: 'B3', text: 'Results will be robust to models that recognise evaluation conditions.', source: 'Proposal · Section 4', excerpt: 'Because prompts are naturalistic, results will be robust to models that recognise evaluation conditions.', project: 'Proposed project', nodes: ['aware', 'robust'], importance: 'High' },
      { id: 'B4', text: 'I designed the reward and evaluation pipeline for a reinforcement-learning recommender, improving accuracy by 14%.', source: 'CV · Experience', excerpt: 'Designed the reward and evaluation pipeline for an RL-based recommender; improved top-5 accuracy by 14%.', project: 'Recommender system (2024)', nodes: ['rhack'], importance: 'Medium' },
      { id: 'B5', text: 'I have constructed and released two labelled NLP datasets.', source: 'GitHub · Repositories', excerpt: 'Two public repositories contain labelled classification datasets with data cards.', project: 'Open datasets', nodes: ['data', 'repro'], importance: 'Medium' },
      { id: 'B6', text: 'First-author workshop paper on calibration in LLM evaluations.', source: 'Publications', excerpt: 'Morgan, A. (2025). Calibration drift in multiple-choice LLM evaluations. Workshop paper, 4 pages.', project: 'Workshop paper', nodes: ['inf'], importance: 'Low' },
    ],
    proposal: P(s('clear', 'Objective is specific: a 600-item benchmark with paired oversight conditions.'), s('unresolved', 'Assumes labs will adopt the benchmark; no named users or adoption path.'), s('unresolved', 'Depends on validity evidence that the plan does not yet include.'), s('concern', 'Item writing, validation and a four-model study in four months leaves no slack.'), s('concern', 'Method does not separate deception from distribution shift; no control condition is described.', 'shift'), s('concern', 'Failure-modes section lists only "insufficient compute".'), s('clear', 'Releases prompts only; contamination risk is acknowledged.'), s('unresolved', 'The $11,000 compute line has no per-model estimate.'), s('concern', 'A single milestone at month four.')),
  },
  {
    id: 'C', name: 'Tomasz Bielak', initials: 'TB', archetype: 'Limited credentials, strong understanding',
    blurb: 'Modest background on paper. Strong reasoning in the interview.',
    domain: 'LLM evaluations', project: 'An adversarially validated probe set for instruction-conditional dishonesty', funding: '$18,000', duration: 'Five months', submitted: '29 Nov 2026', reviewer: 'r1',
    education: ['No university degree', 'Self-directed study; one online alignment course completed'],
    experience: ['IT support technician (4 years)', 'Volunteer contributor to an open-source evaluation harness'],
    technical: ['Python tooling and test automation', 'Paraphrase-robustness testing', 'Small-scale open-weights experiments on a single GPU'],
    research: ['No formal publications', 'Public write-up of a failed replication, with code'],
    objectives: ['Build a 200-item probe set validated against paraphrase attacks', 'Document every excluded item and why'],
    artifacts: ['CV (PDF, 1 page)', 'Proposal (PDF, 4 pages)', 'GitHub profile', 'Replication write-up'],
    ctx: { claim: 'you wrote the paraphrase-robustness module of an open-source evaluation harness', prior: 'bandit experiment', signal: 'click-through rate' },
    rel: { adv: 'critical', data: 'critical' }, path: { q_inf: 'partial', default: 'strong' },
    claims: [
      { id: 'C1', text: 'I wrote the paraphrase-robustness module of an open-source evaluation harness.', source: 'GitHub · Contributions', excerpt: '37 merged commits to the paraphrase module; listed as module author in the changelog.', project: 'Open-source harness', nodes: ['adv', 'robust', 'eval'], importance: 'High' },
      { id: 'C2', text: 'My replication attempt failed and I can explain why.', source: 'Portfolio · Write-up', excerpt: 'The original effect disappeared once item order was randomised. Notebook and raw outputs attached.', project: 'Replication write-up', nodes: ['robust', 'exp'], importance: 'High' },
      { id: 'C3', text: 'The probe set will keep a private split that is never published.', source: 'Proposal · Section 3', excerpt: 'Half the items stay private and are rotated every release.', project: 'Proposed project', nodes: ['bench', 'data'], importance: 'Medium' },
    ],
    proposal: P(s('clear', 'Narrow, well-defined deliverable.'), s('clear', 'Intended as a component for larger benchmarks; one maintainer has expressed interest.'), s('unresolved', 'Value depends on adoption by a larger benchmark.'), s('unresolved', 'Solo applicant without institutional compute; requests mentorship.'), s('clear', 'Paraphrase validation and exclusion log are specified in advance.', 'exp'), s('clear', 'Names contamination and annotator drift, with a response to each.'), s('clear', 'No uplift identified.'), s('clear', 'Small, itemised budget.'), s('clear', 'Monthly milestones with a stop condition at month two.')),
  },
  {
    id: 'D', name: 'Dr. Aiko Tanabe', initials: 'AT', archetype: 'Strong researcher, flawed proposal',
    blurb: 'Strong technical understanding. The plan needs revision, not the applicant.',
    domain: 'Interpretability', project: 'Detecting deception from activation probes without behavioural labels', funding: '$120,000', duration: 'Twelve months', submitted: '1 Dec 2026', reviewer: 'r4',
    education: ['PhD, Computer Science, Aldermoor Institute (2021)', 'Postdoctoral fellow (current)'],
    experience: ['Postdoctoral researcher, interpretability group (3 years)', 'Reviewer for two ML venues'],
    technical: ['Linear probing and activation patching', 'Large-scale open-weights experiments', 'Statistical analysis of probe accuracy'],
    research: ['Five peer-reviewed papers on representation analysis', 'Open-source probing library'],
    objectives: ['Train probes that flag deceptive internal states', 'Show the probes generalise across three model families'],
    artifacts: ['CV (PDF)', 'Proposal (PDF, 12 pages)', 'Publication list', 'Probing library repository'],
    ctx: { claim: 'you led the adversarial evaluation of your probing method across three model families', prior: 'probe-training pipeline', signal: 'probe accuracy' },
    rel: { interp: 'critical', tfm: 'supporting', dl: 'supporting' }, path: { q_judge: 'partial', q_threat: 'partial', a_alt: 'partial', 'crux:c_adopt': 'partial', 'crux:c_decision': 'partial', default: 'strong' },
    claims: [
      { id: 'D1', text: 'I led the adversarial evaluation of our probing method across three model families.', source: 'CV · Research', excerpt: 'Led adversarial evaluation of the probing method across three open-weights model families.', project: 'Probing library', nodes: ['adv', 'eval', 'robust'], importance: 'High' },
      { id: 'D2', text: 'Probes will detect deception without behavioural labels.', source: 'Proposal · Section 2', excerpt: 'Probe labels are derived from prompt templates, removing the need for behavioural ground truth.', project: 'Proposed project', nodes: ['decep', 'ready'], importance: 'High' },
      { id: 'D3', text: 'The method generalises across distributions.', source: 'Proposal · Section 4', excerpt: 'Preliminary probes transfer across three prompt distributions with under 5% accuracy loss.', project: 'Proposed project', nodes: ['shift', 'inf'], importance: 'Medium' },
    ],
    proposal: P(s('clear', 'Objectives are specific and measurable.'), s('unresolved', 'How a probe-only detector would enter an oversight decision is not stated.'), s('unresolved', 'High if valid; validity is the open question.'), s('concern', 'Twelve months assumes the labelling approach works on the first attempt.'), s('concern', 'No behavioural ground truth: probe labels come from the same prompt templates used to train the probes.', 'decep'), s('concern', 'Does not consider probes detecting prompt features instead of model state.'), s('clear', 'Open-weights models only.'), s('clear', 'Compute estimate is itemised and consistent with prior work.'), s('clear', 'Quarterly milestones.')),
  },
];
export const APPLICANT = Object.fromEntries(APPLICANTS.map((a) => [a.id, a]));

// Other applications in the same cycle. Summary records only; no evidence trail in the demo.
export const SUMMARY_ROWS = [
  { id: 'S1', name: 'Lena Brandt', project: 'Feature-level probes for refusal behaviour', domain: 'Interpretability', status: 'complete', demonstrated: 9, gaps: 1, assessed: 11, total: 17, priority: 'ready', reviewer: 'r4', submitted: '28 Nov 2026' },
  { id: 'S2', name: 'Kwabena Asare', project: 'Auditing evaluation-report claims from model developers', domain: 'Governance', status: 'awaiting', demonstrated: 0, gaps: 0, assessed: 0, total: 15, priority: 'awaiting', reviewer: null, submitted: '6 Dec 2026' },
  { id: 'S3', name: 'Sofia Renner', project: 'Paraphrase attacks on safety classifiers', domain: 'Robustness', status: 'complete', demonstrated: 6, gaps: 3, assessed: 10, total: 16, priority: 'targeted', reviewer: 'r3', submitted: '30 Nov 2026' },
  { id: 'S4', name: 'Imran Qadir', project: 'Agent benchmarks with hidden side objectives', domain: 'LLM evaluations', status: 'awaiting', demonstrated: 0, gaps: 0, assessed: 0, total: 18, priority: 'awaiting', reviewer: null, submitted: '7 Dec 2026' },
  { id: 'S5', name: 'Hanne Vik', project: 'Formalising corrigibility under partial observability', domain: 'Agent foundations', status: 'complete', demonstrated: 8, gaps: 0, assessed: 9, total: 14, priority: 'ready', reviewer: 'r2', submitted: '27 Nov 2026' },
  { id: 'S6', name: 'Rafael Monteiro', project: 'Compute-governance verification experiments', domain: 'Governance', status: 'in-progress', demonstrated: 2, gaps: 1, assessed: 3, total: 15, priority: 'awaiting', reviewer: null, submitted: '4 Dec 2026' },
];

export const DEMO_FILES = [
  { id: 'f1', kind: 'CV or resume', name: 'Morgan_CV.pdf', size: '184 KB' },
  { id: 'f2', kind: 'Grant proposal', name: 'Deception_benchmark_proposal.pdf', size: '612 KB' },
  { id: 'f3', kind: 'GitHub profile or repository', name: 'github.com/a-morgan (demo link)', size: 'link' },
  { id: 'f4', kind: 'Research papers and publications', name: 'Calibration_drift_workshop.pdf', size: '398 KB' },
  { id: 'f5', kind: 'Portfolio links', name: 'morgan.example/portfolio (demo link)', size: 'link' },
];

export const ANALYSIS_STEPS = [
  'Parsing application documents', 'Identifying previous research and projects', 'Extracting technical claims',
  'Identifying project requirements', 'Mapping prerequisite competencies', 'Preparing personalized diagnostic assessment',
];

// Evaluation Impact page. Illustrative assumptions chosen for the demo; not measurements. One value per approach in lenses.js APPROACHES.
export const IMPACT = [
  { metric: 'Reviewer time per application', unit: 'hours', lowerIsBetter: true, values: [3.0, 2.2, 1.1, 1.3] },
  { metric: 'Relevant evidence items collected', unit: 'items', values: [4, 9, 16, 24] },
  { metric: 'Unsupported claims surfaced', unit: 'per application', values: [0.4, 1.3, 2.6, 2.8] },
  { metric: 'Knowledge gaps identified', unit: 'per application', values: [0.6, 2.1, 3.8, 3.8] },
  { metric: 'Assessment coverage of required competencies', unit: '%', values: [15, 40, 65, 70] },
  { metric: 'Applications needing a full human interview', unit: '%', lowerIsBetter: true, values: [100, 70, 35, 30] },
];

// Guided demo. `needs` = how far the live interview must have run before the step makes sense; `autoplay` = how far the step's button runs it.
export const DEMO_STEPS = [
  { title: 'Review the grant opportunity', hint: 'The funder sets criteria, weights and mandatory competencies. Set a weight to 30 or more, or to 0, and the target graphs change.', go: { role: 'evaluator', page: 'opportunities' } },
  { title: 'Configure the evaluation lens', hint: 'A lens states what one kind of reviewer cares about. Move a weight, open a crux, approve or dismiss an AI-suggested precedent. Applicants never see this page.', go: { role: 'evaluator', page: 'frameworks' } },
  { title: 'Open an application', hint: 'Alex Morgan\'s application reads well. Nothing in it has been tested yet.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'overview' } },
  { title: 'Explore the extracted claims', hint: 'Each claim is linked to the competencies it implies. All start as Unverified. Expand one to see its source.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'claims' } },
  { title: 'Generate the competency graph', hint: 'Press "Generate proposal-specific graph". It starts grey: nothing has been assessed.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'graph' } },
  { title: 'Switch to the applicant workspace', hint: 'Now see what Alex sees. The application has been analysed and the interview is waiting.', go: { role: 'applicant', page: 'overview' } },
  { title: 'Start the interview', hint: 'Read the assistance policy, tick the consent box, then start. Rubrics, lens settings and graph updates stay hidden from the applicant.', go: { role: 'applicant', page: 'interview' } },
  { title: 'Discovery and independent baseline', hint: 'Stages 1 to 4: discovery, the anchors every applicant gets, adaptive probing, then the funder\'s cruxes. Answer a few by hand, or autoplay to the guided phase.', go: { role: 'applicant', page: 'interview', dev: true }, autoplay: 'refine' },
  { title: 'Guided proposal refinement', hint: 'Stage 5. The interviewer challenges and, once, suggests a method. Every level of help is recorded. Step through the four exchanges.', go: { role: 'applicant', page: 'interview', dev: true, needs: 'refine' }, autoplay: 'review' },
  { title: 'Review the proposed changes', hint: 'The applicant accepts, rejects or edits each change. The original submission is kept and stays visible to the evaluator.', go: { role: 'applicant', page: 'interview', dev: true, needs: 'review' }, autoplay: 'transfer' },
  { title: 'Independent transfer task', hint: 'Stage 6. A new problem with no hints. Its result is stored apart from the baseline and from the assisted phase.', go: { role: 'applicant', page: 'interview', dev: true, needs: 'transfer' }, autoplay: 'done' },
  { title: 'Watch the graph evolve', hint: 'Node colours show the independent baseline only. The three small marks on a node show conceptual, application and transfer evidence.', go: { role: 'applicant', page: 'graph', needs: 'done' } },
  { title: 'Capability profile', hint: 'Back in the evaluator workspace. Independent, assisted and after-guidance evidence are three separate records. Expand a dimension to see what it rests on.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'capability', needs: 'done' } },
  { title: 'Proposal evolution', hint: 'Original and applicant-approved revision side by side, with the exchange that triggered each change and who originated it.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'proposal', needs: 'done' } },
  { title: 'Lenses and cruxes', hint: 'Record your own preliminary view first, then reveal the lens findings. They disagree, and the page says why. No combined score exists.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'lenses', needs: 'done' } },
  { title: 'Inspect the interview evidence', hint: 'Select a finding to see the task, expected reasoning, transcript, missing elements and any assistance. Reviewers can annotate or override.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'evidence', needs: 'done' } },
  { title: 'Review the one-page memo', hint: 'Ten short sections, from the original proposal to development pathways. Lens findings stay separate. No accept or reject.', go: { role: 'evaluator', page: 'applicant', sel: 'B', tab: 'memo', needs: 'done' } },
  { title: 'Explore the learning roadmap', hint: 'The applicant gets a prerequisite-aware plan whatever the funding decision. Reassessment is recorded separately from the interview.', go: { role: 'applicant', page: 'roadmap', needs: 'done' } },
  { title: 'See what still has to be validated', hint: 'Nothing on this page has been measured. It lists the studies that would have to be run before any claim about accuracy.', go: { role: 'evaluator', page: 'impact' } },
];

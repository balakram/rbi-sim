# Finance & Management descriptive practice questions with condensed model answers.
D = [
 dict(topic='Banking Regulation', qtype='explain', marks=15, word_limit=500, difficulty='medium',
  stem='Explain the three pillars of the Basel III framework. How has Basel III strengthened the resilience of Indian banks?',
  model='''Basel III, developed by the Basel Committee on Banking Supervision after the 2008 crisis, strengthens the quality and quantity of bank capital and introduces liquidity and leverage standards. It retains the three-pillar structure.

Pillar 1 — Minimum requirements. Capital against credit, market and operational risk. Basel III raised the share of high-quality Common Equity Tier 1 (CET1) and added buffers: a capital conservation buffer of 2.5%, a counter-cyclical capital buffer (0–2.5%) to be built in good times, and extra loss absorbency for systemically important banks. It also introduced a leverage ratio (a non-risk-based backstop) and two liquidity ratios — the Liquidity Coverage Ratio (high-quality liquid assets to cover 30 days of stressed outflows) and the Net Stable Funding Ratio (stable funding over one year).

Pillar 2 — Supervisory review. Banks run an Internal Capital Adequacy Assessment Process (ICAAP) to capture risks not covered in Pillar 1 — concentration, interest-rate risk in the banking book, liquidity — and supervisors can require additional capital.

Pillar 3 — Market discipline. Detailed public disclosures on capital, risk exposures and risk management let investors and depositors assess banks.

India's implementation. The RBI set stricter-than-Basel norms: minimum CET1 of 5.5% (versus 4.5%), total capital of 9% (versus 8%), plus the 2.5% conservation buffer, so 11.5% CRAR overall; higher leverage ratio requirements for D-SIBs; and LCR/NSFR of 100%.

Impact on resilience. (1) Higher and better-quality capital let banks absorb the NPA clean-up after the asset quality review and the pandemic shock. (2) Liquidity ratios reduced dependence on volatile funding. (3) Buffers and D-SIB surcharges limit systemic risk. (4) Disclosures improved transparency. Indian banks' capital adequacy and asset quality are now much stronger than in the mid-2010s, as shown by the RBI's Financial Stability Reports.

Limitations: capital requirements can restrain credit growth for public sector banks dependent on government recapitalisation, and risk weights can be gamed. Overall, Basel III has made the Indian banking system considerably more resilient.''',
  points=[('Background: post-2008 BCBS reforms', ['bcbs', 'basel committee', '2008']),
          ('Pillar 1: capital, CET1, buffers', ['pillar 1', 'cet1', 'conservation buffer', 'counter-cyclical', 'countercyclical']),
          ('Leverage ratio', ['leverage ratio']),
          ('Liquidity: LCR and NSFR', ['lcr', 'nsfr', 'liquidity coverage', 'net stable funding']),
          ('Pillar 2: supervisory review / ICAAP', ['pillar 2', 'icaap', 'supervisory review']),
          ('Pillar 3: disclosure / market discipline', ['pillar 3', 'market discipline', 'disclosure']),
          ('RBI stricter norms (5.5%, 9%, 11.5%)', ['5.5', '11.5', '9%', 'd-sib']),
          ('Impact on Indian banks', ['npa', 'resilien', 'financial stability report'])]),
 dict(topic='Banking', qtype='analytical', marks=15, word_limit=500, difficulty='hard',
  stem='Analyse the causes of the rise in non-performing assets in Indian banks during 2014–2018 and the measures that led to their resolution.',
  model='''Gross NPAs of scheduled commercial banks rose sharply in the mid-2010s, peaking around 2018, particularly at public sector banks.

Causes.
1. Credit boom of 2006–2011: rapid lending to infrastructure, power, steel and telecom on optimistic growth assumptions.
2. Project stress: delays in land acquisition, environmental clearances, fuel linkages and coal block cancellations stalled projects.
3. Global slowdown and commodity price falls hurt metals and exporters.
4. Weak appraisal and governance: over-reliance on promoters, inadequate due diligence, connected lending and some fraud.
5. Evergreening and forbearance: restructuring schemes (CDR, 5/25, SDR) allowed bad loans to be classified as standard.
6. Weak recovery laws: DRTs and SARFAESI were slow; promoters faced little loss of control.

Recognition. The RBI's Asset Quality Review (2015–16) forced banks to classify stressed loans correctly, revealing the true extent of NPAs. The February 2018 framework replaced earlier restructuring schemes.

Measures for resolution.
• Insolvency and Bankruptcy Code, 2016: time-bound resolution, creditor-in-control model, Section 29A barring defaulting promoters — changed borrower behaviour.
• 4R strategy: Recognition, Resolution, Recapitalisation (large government capital infusion in PSBs) and Reforms (EASE agenda, mergers of PSBs, better governance).
• Prompt Corrective Action framework restricting weak banks' lending and dividends.
• Strengthened SARFAESI and DRT processes; creation of the National Asset Reconstruction Company (NARCL) for legacy bad loans.
• Central Repository of Information on Large Credits (CRILC) to monitor large exposures.

Outcome. Gross NPAs fell substantially by the early 2020s, provisioning coverage rose and bank profitability recovered.

Lessons: rigorous credit appraisal, early recognition, credible insolvency regimes and governance reform are essential to avoid a repeat.''',
  points=[('Credit boom and infrastructure lending', ['credit boom', 'infrastructure', 'power', 'steel']),
          ('Project delays / clearances', ['clearance', 'land acquisition', 'delay', 'stalled']),
          ('Weak appraisal, governance, fraud', ['appraisal', 'governance', 'fraud', 'due diligence']),
          ('Evergreening / restructuring forbearance', ['evergreen', 'restructur', 'forbearance']),
          ('Asset Quality Review', ['asset quality review', 'aqr']),
          ('IBC 2016', ['ibc', 'insolvency and bankruptcy']),
          ('4R / recapitalisation / PCA', ['4r', 'recapitali', 'prompt corrective', 'pca']),
          ('Outcome and lessons', ['declined', 'fell', 'lesson', 'conclusion'])]),
 dict(topic='Fintech', qtype='critical', marks=15, word_limit=500, difficulty='medium',
  stem='Critically examine the opportunities and risks of digital lending in India. How has the RBI responded?',
  model='''Digital lending uses online platforms, mobile apps and data analytics to originate, assess and service loans. It ranges from banks\' and NBFCs\' own apps to partnerships with fintech lending service providers (LSPs).

Opportunities.
1. Inclusion: thin-file borrowers, gig workers and small merchants can be assessed using alternative data (UPI transactions, GST returns, account aggregator data).
2. Speed and cost: automated underwriting reduces turnaround time and operating costs, making small-ticket loans viable.
3. MSME credit: invoice financing and cash-flow-based lending narrow the MSME credit gap.
4. Competition and innovation improve customer experience.

Risks.
1. Consumer harm: unregulated apps charging very high hidden fees, coercive recovery practices and harassment, misuse of phone contacts and photos.
2. Data privacy: excessive data collection and sharing without consent.
3. Credit risk: rapid growth of unsecured small loans and possible over-indebtedness; weak models untested through a cycle.
4. Regulatory arbitrage: fintechs doing balance-sheet lending outside regulation; first-loss default guarantees that obscure risk.
5. Cyber and operational risks; outsourcing and third-party risk.

RBI's response. After a Working Group on Digital Lending, the RBI issued digital lending guidelines (2022, consolidated later) that require:
• loans to be disbursed and repaid directly between the borrower's and the regulated entity's accounts, not through LSP pool accounts;
• a Key Fact Statement with the all-inclusive annual percentage rate before the contract, and a cooling-off period to exit without penalty;
• data collection only with explicit consent, need-based and with a right to delete; no access to contacts/media;
• grievance officers and redressal timelines;
• rules on default loss guarantees (capped) and reporting to credit bureaus.
The RBI also tightened risk weights on unsecured consumer credit, and has worked on a framework to identify legitimate lending apps.

Assessment. These measures protect borrowers while allowing innovation, but enforcement against illegal apps outside the regulated system needs coordination with the government and app stores.

Conclusion. Digital lending can be a powerful inclusion tool if growth is matched by responsible underwriting, data protection and strong conduct regulation.''',
  points=[('Definition and models (REs, LSPs)', ['lending service provider', 'lsp', 'regulated entit', 'fintech']),
          ('Inclusion via alternative data', ['alternative data', 'thin-file', 'account aggregator', 'gst']),
          ('MSME / speed / cost', ['msme', 'speed', 'cost']),
          ('Consumer harm and recovery abuse', ['harass', 'recovery', 'hidden', 'predatory']),
          ('Data privacy', ['privacy', 'consent', 'data']),
          ('Credit risk / unsecured loans', ['unsecured', 'over-indebted', 'credit risk']),
          ('RBI guidelines: direct flow, KFS, APR, cooling-off', ['key fact', 'apr', 'cooling-off', 'cooling off', 'direct']),
          ('Balanced conclusion', ['conclusion', 'innovation'])]),
 dict(topic='Corporate Governance', qtype='discuss', marks=15, word_limit=500, difficulty='medium',
  stem='What is corporate governance? Discuss its importance for banks and the key reforms in bank governance in India.',
  model='''Corporate governance is the system of rules, practices and processes by which a company is directed and controlled, balancing the interests of shareholders, management, employees, customers, creditors and society. Its core principles are accountability, transparency, fairness and responsibility.

Why it matters more for banks.
1. Banks are highly leveraged and use depositors' money, so the main stakeholders are depositors, not only shareholders.
2. Opacity of bank assets makes risk-taking hard for outsiders to judge.
3. Systemic importance: failure of a bank can spread through the payment system and confidence channels.
4. Public trust and the implicit government guarantee create moral hazard.
Weak governance contributed to episodes such as the YES Bank and PMC Bank crises and to the NPA build-up.

Key reforms in India.
• Board quality: the RBI's guidelines (2021) on corporate governance in banks set limits on the tenure of MD & CEOs and whole-time directors, upper age limits, and a requirement that the chair be independent.
• Board committees: Audit, Risk Management and Nomination & Remuneration Committees with a majority of independent directors; Chief Risk Officer and Chief Compliance Officer with independence and direct board access.
• Remuneration: compensation guidelines linking variable pay to risk, with deferral, malus and clawback.
• Public sector banks: Banks Board Bureau (succeeded by the Financial Services Institutions Bureau) for appointments, separation of chairman and MD roles, and the EASE reform index.
• Ownership: fit-and-proper criteria and dilution norms for promoters of private banks.
• Cooperative banks: the Banking Regulation (Amendment) Act, 2020 brought them under stronger RBI regulation.
• Statutory audit and concurrent audit reforms and risk-based supervision.

Conclusion. Good governance is a bank's first line of defence. Strong boards, independent risk and compliance functions and incentive structures aligned with long-term stability protect depositors and the financial system.''',
  points=[('Definition and principles', ['transparen', 'accountab', 'fairness', 'directed and controlled']),
          ('Why banks are special: depositors, leverage', ['depositor', 'leverage', 'systemic']),
          ('Examples of failures', ['yes bank', 'pmc', 'failure']),
          ('Board independence and tenure rules', ['independent', 'tenure', 'board']),
          ('Risk and compliance officers / committees', ['chief risk officer', 'cro', 'compliance', 'committee']),
          ('Remuneration: malus and clawback', ['malus', 'clawback', 'remuneration', 'compensation']),
          ('PSB / cooperative bank reforms', ['banks board bureau', 'fsib', 'cooperative', 'ease']),
          ('Conclusion', ['conclusion', 'trust'])]),
 dict(topic='Leadership', qtype='compare', marks=15, word_limit=500, difficulty='medium',
  stem='Compare transactional and transformational leadership. Which style is more suitable for managing change in a public sector organisation like the RBI? Justify with examples.',
  model='''Transactional leadership is based on exchange: leaders clarify roles and goals and use rewards and corrective action to get compliance. Its elements are contingent reward and management by exception (active or passive). Transformational leadership (Burns, Bass) seeks to change followers\' values and aspirations so that they perform beyond expectations; its four "I"s are idealised influence, inspirational motivation, intellectual stimulation and individualised consideration.

Comparison.
• Basis: exchange and rules vs vision and values.
• Focus: efficiency and stability vs change and innovation.
• Motivation: extrinsic rewards vs intrinsic commitment.
• Time horizon: short-term targets vs long-term development of people.
• Risk: transactional leadership can stifle initiative; transformational leadership can create over-dependence on a charismatic leader.

Suitability for change in a public institution. A central bank must be stable, rule-based and accountable, so transactional elements — clear procedures, compliance, defined responsibilities — are essential. But major changes, such as adopting inflation targeting, moving to risk-based supervision, rolling out digital payments infrastructure or building data analytics capability, require staff to accept new ways of working. Transformational leadership helps by:
– communicating a compelling purpose (e.g. price stability as public service);
– encouraging staff to question old practices and learn new skills;
– coaching individuals and recognising contributions;
– role-modelling integrity, which builds trust in a regulator.

Example: successful digital transformation projects combine a clear vision and senior sponsorship (transformational) with detailed project plans, milestones and accountability (transactional).

Conclusion. The best approach is a blend — the "full-range leadership" view: transformational leadership to drive and sustain change, supported by transactional discipline to ensure reliability and accountability in a regulatory institution.''',
  points=[('Transactional definition: exchange, contingent reward', ['contingent reward', 'exchange', 'management by exception']),
          ('Transformational definition: four Is', ['idealised influence', 'idealized', 'inspirational', 'intellectual stimulation', 'individuali']),
          ('Comparison points', ['intrinsic', 'extrinsic', 'stability', 'innovation']),
          ('Central-bank context', ['central bank', 'rbi', 'regulator', 'public sector']),
          ('Examples of change', ['digital', 'inflation targeting', 'risk-based', 'example']),
          ('Blend / full-range conclusion', ['blend', 'full-range', 'full range', 'combination'])]),
 dict(topic='Risk Management', qtype='explain', marks=15, word_limit=500, difficulty='hard',
  stem='Explain the major types of risk faced by banks and the tools used to measure and manage them.',
  model='''Banks transform short-term deposits into long-term loans and bear several risks.

1. Credit risk — the risk that a borrower fails to repay. Measured through credit ratings, probability of default (PD), loss given default (LGD) and exposure at default (EAD); expected loss = PD × LGD × EAD. Managed by appraisal, collateral, exposure and concentration limits, diversification, credit derivatives, provisioning (moving to expected-credit-loss provisioning) and capital.
2. Market risk — losses from movements in interest rates, exchange rates, equity and commodity prices in the trading book. Measured by Value at Risk, expected shortfall, duration and sensitivity analysis; managed with limits, hedging (futures, swaps, options) and capital.
3. Interest-rate risk in the banking book — mismatch in repricing of assets and liabilities affects net interest income and economic value. Measured by gap analysis and duration gap; managed by ALM, matching and swaps.
4. Liquidity risk — inability to meet obligations without heavy losses. Measured by structural liquidity statements, LCR and NSFR; managed by diversified funding, liquidity buffers and contingency funding plans.
5. Operational risk — losses from failed processes, people, systems or external events, including fraud and cyber attacks. Managed by internal controls, segregation of duties, business continuity plans, insurance and capital under the standardised approach.
6. Others: concentration, reputational, compliance/legal, strategic, model risk and, increasingly, climate risk.

Integrated framework. Enterprise risk management with a board-approved risk appetite, an independent Chief Risk Officer, the three lines of defence (business, risk/compliance, internal audit), stress testing and ICAAP under Basel Pillar 2.

Conclusion. Risk cannot be eliminated, but measuring it consistently and pricing it into loans, capital and liquidity keeps banks solvent and protects depositors.''',
  points=[('Credit risk with PD/LGD/EAD', ['credit risk', 'pd', 'lgd', 'ead', 'probability of default']),
          ('Market risk with VaR', ['market risk', 'value at risk', 'var']),
          ('Interest rate risk / ALM / gap', ['interest rate risk', 'alm', 'gap analysis', 'duration']),
          ('Liquidity risk with LCR/NSFR', ['liquidity risk', 'lcr', 'nsfr']),
          ('Operational risk', ['operational risk', 'fraud', 'cyber']),
          ('Other risks', ['reputational', 'concentration', 'climate', 'compliance']),
          ('ERM / three lines of defence / stress testing', ['three lines', 'risk appetite', 'stress test', 'enterprise risk']),
          ('Conclusion', ['conclusion'])]),
 dict(topic='Motivation', qtype='short', marks=10, word_limit=300, difficulty='easy',
  stem='Explain Herzberg\'s two-factor theory. How can a manager use it to improve employee motivation?',
  model='''Frederick Herzberg found that the factors causing job satisfaction are different from those causing dissatisfaction.

Hygiene factors relate to the job context: salary, company policy, supervision, working conditions, job security and relations with colleagues. When inadequate they cause dissatisfaction, but improving them only removes dissatisfaction — it does not motivate.

Motivators relate to the job content: achievement, recognition, the work itself, responsibility, advancement and growth. Their presence creates satisfaction and motivation.

Thus satisfaction and dissatisfaction are not opposite ends of one scale: the opposite of satisfaction is "no satisfaction", and the opposite of dissatisfaction is "no dissatisfaction".

Applying it.
1. First fix hygiene: fair pay, clear policies, good working conditions and supportive supervision.
2. Then build motivators through job enrichment — give whole tasks, more autonomy and responsibility; recognise achievements publicly; offer learning and career growth; delegate meaningful projects.
3. Use feedback and goal setting so employees see their achievements.

Criticism: based on a limited sample of accountants and engineers and on self-reports (critical incident method), and pay can motivate in some contexts. Still, it is a useful guide for job design.''',
  points=[('Hygiene factors listed', ['hygiene', 'salary', 'policy', 'working conditions']),
          ('Motivators listed', ['motivator', 'achievement', 'recognition', 'responsibility']),
          ('Not opposite ends of one scale', ['no satisfaction', 'no dissatisfaction', 'opposite']),
          ('Application: job enrichment', ['job enrichment', 'autonomy', 'recogni']),
          ('Criticism', ['criticism', 'limitation', 'sample'])]),
 dict(topic='Corporate Finance', qtype='compare', marks=10, word_limit=300, difficulty='medium',
  stem='Compare NPV and IRR as methods of capital budgeting. Why is NPV generally preferred?',
  model='''Both are discounted cash flow methods that account for the time value of money.

Net Present Value (NPV) = present value of expected cash inflows − initial investment, discounted at the cost of capital. Accept if NPV > 0. It measures the absolute increase in shareholder wealth.

Internal Rate of Return (IRR) is the discount rate at which NPV = 0. Accept if IRR > cost of capital. It is a percentage measure, easy to communicate.

Comparison.
• Output: NPV in rupees; IRR as a rate.
• Reinvestment assumption: NPV assumes cash flows are reinvested at the cost of capital (more realistic); IRR assumes reinvestment at the IRR itself.
• Multiple or no IRR: non-conventional cash flows (sign changes) can give several IRRs or none; NPV is always unique.
• Mutually exclusive projects: IRR can rank projects differently from NPV when they differ in size or timing of cash flows; NPV correctly picks the one that adds more value.
• Additivity: NPVs of projects add up; IRRs do not.
• Varying discount rates over time can be handled by NPV, not by a single IRR.

Why NPV is preferred: it is consistent with the goal of maximising shareholder wealth and avoids the ranking and multiple-IRR problems. IRR (or modified IRR) remains useful as a supplementary measure of the margin of safety.''',
  points=[('NPV definition and rule', ['present value', 'npv > 0', 'npv']),
          ('IRR definition and rule', ['irr', 'npv = 0', 'npv equals zero', 'cost of capital']),
          ('Reinvestment assumption', ['reinvest']),
          ('Multiple IRR / non-conventional flows', ['multiple irr', 'non-conventional', 'sign change']),
          ('Ranking conflict / scale / additivity', ['mutually exclusive', 'ranking', 'additiv', 'scale']),
          ('Conclusion: NPV preferred, wealth maximisation', ['wealth', 'preferred'])]),
 dict(topic='Financial Markets', qtype='short', marks=10, word_limit=300, difficulty='medium',
  stem='What are derivatives? Explain how a company can use forwards and options to hedge foreign exchange risk.',
  model='''A derivative is a financial contract whose value is derived from an underlying asset or variable such as a currency, interest rate, stock, index or commodity. The main types are forwards, futures, options and swaps. They are used for hedging, speculation and arbitrage.

Foreign exchange risk. An Indian importer who must pay $1 million in three months loses if the rupee depreciates; an exporter receiving dollars loses if the rupee appreciates.

Hedging with a forward contract. The importer books a forward contract with a bank to buy $1 million at a fixed rate (say ₹84) in three months. Whatever the spot rate then, the rupee cost is locked. Advantage: complete certainty and no upfront cost. Disadvantage: the firm cannot benefit if the rupee strengthens, and the contract is an obligation.

Hedging with an option. The importer buys a call option on dollars at a strike of ₹84 by paying a premium. If the rupee weakens to ₹86, it exercises the option and pays ₹84; if the rupee strengthens to ₹82, it lets the option lapse and buys at the cheaper spot rate. The option acts like insurance — it limits downside while keeping upside, at the cost of the premium. An exporter would similarly buy a put option on dollars.

Other tools include currency futures on exchanges and currency swaps for long-term borrowings. Firms should hedge based on a board-approved policy and avoid speculative positions.''',
  points=[('Derivative definition and types', ['underlying', 'derived', 'futures', 'swap']),
          ('Exposure example (importer/exporter)', ['importer', 'exporter', 'depreciat', 'apprecia']),
          ('Forward hedge locks rate', ['forward', 'lock', 'fixed rate']),
          ('Option hedge: premium, downside protection', ['option', 'premium', 'call', 'put']),
          ('Trade-offs / other tools', ['upside', 'insurance', 'futures', 'policy'])]),
 dict(topic='Organisational Behaviour', qtype='short', marks=10, word_limit=300, difficulty='easy',
  stem='What is emotional intelligence? Why is it important for managers in banking?',
  model='''Emotional intelligence (EI) is the ability to recognise, understand and manage one's own emotions and to recognise and influence the emotions of others. Daniel Goleman popularised a model with five components:
1. Self-awareness — knowing one's emotions, strengths and limits.
2. Self-regulation — controlling impulses, staying calm under pressure.
3. Motivation — drive to achieve beyond external rewards.
4. Empathy — understanding others' feelings and perspectives.
5. Social skills — managing relationships, influencing, resolving conflict.

Importance for bank managers.
• Customer service: handling complaints and stressed customers (for example, borrowers in default) with empathy and calm.
• Team leadership: motivating staff during targets, audits and transfers; reducing conflict and attrition.
• Decision-making under pressure: avoiding impulsive credit or recovery decisions.
• Ethical conduct: self-regulation helps resist pressure for mis-selling or rule-bending.
• Change management: helping teams adapt to digitalisation and restructuring.
• Negotiation with borrowers, vendors and regulators.

EI can be developed through feedback (e.g. 360-degree reviews), coaching and reflective practice, which is why many banks include it in leadership development.''',
  points=[('Definition', ['recognise', 'manage', 'emotions']),
          ('Five components', ['self-awareness', 'self-regulation', 'empathy', 'social skill', 'motivation']),
          ('Customer service application', ['customer', 'complaint']),
          ('Team leadership and conflict', ['team', 'conflict', 'motivat']),
          ('Ethics / pressure / development', ['ethic', 'pressure', 'coaching', 'develop'])]),
 dict(topic='Change Management', qtype='analytical', marks=10, word_limit=300, difficulty='medium',
  stem='Why do employees resist organisational change? Suggest strategies to overcome resistance.',
  model='''Organisational change — new technology, restructuring, processes or culture — often meets resistance.

Reasons for resistance.
Individual: fear of the unknown and of job loss; loss of status, power or skills becoming obsolete; habit and comfort with routines; economic insecurity; selective perception.
Organisational: structural inertia, group norms, threats to established power or resource allocations, and past failed changes that breed cynicism. Poor communication makes rumours fill the gap.

Strategies (Kotter and Schlesinger, Lewin):
1. Education and communication — explain why change is needed and its benefits, with data.
2. Participation and involvement — involve employees in designing the change; people support what they help create.
3. Facilitation and support — training for new skills, counselling, time to adjust.
4. Negotiation and agreement — offer incentives or concessions where people genuinely lose.
5. Building a guiding coalition and quick wins (Kotter's 8 steps) to show progress.
6. Leadership role-modelling and consistent messages.
7. Use Lewin's model: unfreeze (create urgency), change, and refreeze (reward new behaviour, update systems).
Manipulation or coercion may work in a crisis but damage trust and should be a last resort.

Conclusion: resistance is natural and can signal genuine problems; listening to it and involving people turns resistance into commitment.''',
  points=[('Individual reasons: fear, habit, security', ['fear', 'habit', 'security', 'unknown']),
          ('Organisational reasons: inertia, power', ['inertia', 'power', 'group norm']),
          ('Communication and education', ['communicat', 'educat']),
          ('Participation and support', ['participat', 'involve', 'training', 'support']),
          ('Lewin / Kotter frameworks', ['lewin', 'kotter', 'unfreeze', 'quick win'])]),
 dict(topic='Financial System', qtype='short', marks=10, word_limit=300, difficulty='medium',
  stem='Explain the role of Non-Banking Financial Companies (NBFCs) in India and the main features of the RBI\'s scale-based regulation.',
  model='''NBFCs are companies registered under the Companies Act that undertake lending, investment, leasing, hire-purchase and similar activities but, unlike banks, generally cannot accept demand deposits, are not part of the payment and settlement system in the same way, and cannot issue cheques drawn on themselves.

Role.
• Credit to underserved segments: MSMEs, vehicle and gold loans, microfinance, affordable housing and rural borrowers.
• Last-mile reach and specialised products with faster processing.
• Infrastructure finance through IFCs and government-owned NBFCs.
• Complement to banks and an important channel of monetary transmission.

Concerns highlighted by the IL&FS (2018) and DHFL failures: asset–liability mismatches, reliance on short-term market funding, interconnectedness with banks and mutual funds, and governance weaknesses.

Scale-Based Regulation (SBR), effective October 2022, regulates NBFCs according to size and risk in four layers:
1. Base Layer — smaller non-deposit-taking NBFCs (below ₹1,000 crore assets) and some categories; lighter regulation.
2. Middle Layer — deposit-taking NBFCs and larger non-deposit-taking ones; stricter capital and governance norms.
3. Upper Layer — NBFCs identified by the RBI as systemically significant; bank-like norms, including Common Equity Tier 1 requirements, large-exposure limits and mandatory listing.
4. Top Layer — ideally empty; for NBFCs whose risk rises sharply.
SBR also aligned NPA recognition to 90 days, and strengthened governance, compensation and disclosure.

Thus SBR balances NBFC flexibility with financial stability.''',
  points=[('Definition and difference from banks', ['demand deposit', 'cheque', 'payment']),
          ('Role: MSME, last mile, specialised credit', ['msme', 'last-mile', 'last mile', 'microfinance']),
          ('IL&FS / DHFL concerns', ['il&fs', 'ilfs', 'dhfl', 'mismatch']),
          ('Four layers of SBR', ['base layer', 'middle layer', 'upper layer', 'top layer']),
          ('Stricter norms for upper layer', ['cet1', 'common equity', 'listing', 'large exposure'])]),
]

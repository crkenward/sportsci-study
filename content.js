/* Study content. All lessons, questions and case studies here are original.
   Question format: q = stem, o = three options, a = index of the correct one,
   d = exam outline task (domain number + letter), why = explanation. */
window.CONTENT = {
  domains: {
    1: { name: "Sport science theory and process", n: 24 },
    2: { name: "Interdisciplinary needs analysis", n: 25 },
    3: { name: "Assessment and monitoring", n: 29 },
    4: { name: "Data management", n: 22 }
  },
  sections: [
    { n: 1, name: "Training Theory and Process", ch: [1, 2, 3, 4] },
    { n: 2, name: "Needs Analysis", ch: [5, 6] },
    { n: 3, name: "Technology and Data Preparation", ch: [7, 8] },
    { n: 4, name: "External and Internal Load Data Collection", ch: [9, 10, 11, 12, 13, 14, 15, 16, 17] },
    { n: 5, name: "Data Analysis and Delivery", ch: [18, 19, 20, 21, 22] },
    { n: 6, name: "Special Topics", ch: [23, 24, 25, 26, 27, 28, 29] },
    { n: 7, name: "Education and Communication", ch: [30, 31] }
  ],
  titles: {
    1: "Performance Dimensions", 2: "Training Load Model",
    3: "Periodization and Programming for Individual Sports",
    4: "Periodization and Programming for Team Sports",
    5: "Key Performance Indicators", 6: "Profiling and Benchmarking",
    7: "Technological Implementation", 8: "Data Hygiene",
    9: "Characteristics of Tracking Systems and Load Monitoring",
    10: "Analysis of Tracking Systems and Load Monitoring",
    11: "Kinematics and Gait Analysis", 12: "Kinetics and Force Platforms",
    13: "Strength Tracking and Analysis", 14: "Heart Rate and Heart Rate Variability",
    15: "Electroencephalography and Electroneuromyography",
    16: "Biomarkers for Health and Performance",
    17: "Perception of Effort and Subjective Monitoring",
    18: "Statistical Modeling", 19: "Injury Risk Model",
    20: "Data Mining and Nonlinear Data Analysis", 21: "Data Delivery and Reporting",
    22: "Performance Interventions and Operationalizing Data",
    23: "Recovery and Sleep", 24: "Fueling and Nutrition", 25: "Environmental Stress",
    26: "Psychobiology: Flow State as a Countermeasure to Mental Fatigue",
    27: "Neuroscience Approach to Performance", 28: "Motor Performance",
    29: "Sport Science of Injury", 30: "Interdisciplinary Support",
    31: "Information Dissemination"
  },
  /* Words in each chapter of the book (2022 edition), counted from the ebook, references excluded. */
  words: { 1: 5519, 2: 8136, 3: 7670, 4: 5412, 5: 7877, 6: 7410, 7: 4024, 8: 6031, 9: 4182, 10: 6815, 11: 7475, 12: 6600, 13: 6859, 14: 7215, 15: 8475, 16: 7653, 17: 12151, 18: 10283, 19: 5832, 20: 6018, 21: 10571, 22: 6800, 23: 5092, 24: 8530, 25: 5947, 26: 6741, 27: 8185, 28: 5081, 29: 8727, 30: 6902, 31: 6360 },
  /* Original passage for the reading-speed test. */
  speedText: [
    "Monitoring only helps when it changes a decision. A squad may wear tracking units every day, fill in wellness surveys each morning and jump on a force platform twice a week, yet still train exactly as planned whatever the numbers say. In that case the staff are collecting data, not using it.",
    "A better starting point is the decision itself. Suppose a coach must choose how hard to train two days after a match. The sport scientist can ask which measure would shift that choice, how much it normally varies from day to day, and how large a change would be worth acting on. A small drop in jump height may be nothing more than ordinary variation. A drop well beyond the usual variation, seen alongside poor sleep and higher ratings of effort, tells a more convincing story.",
    "Even then, the numbers do not decide. They narrow the uncertainty, and the coach, the medical staff and the athlete add what the numbers cannot show."
  ],
  chapters: {}, // filled in by the section files
  tests: {},
  cases: [
    {
      id: "case1", kind: "Athlete scenario", title: "Midfielder in a congested schedule",
      info: [
        ["Sport", "Women's soccer, professional"],
        ["Position", "Central midfielder, starts every match"],
        ["Season", "In-season, week 10"],
        ["Age", "24"],
        ["Injury history", "Grade 1 left hamstring strain 5 months ago; fully cleared"],
        ["Current situation", "The athlete says her legs feel \"heavy\" and that she has slept badly since the team moved to two matches a week."],
        ["Reports from staff", "The physiotherapist finds no pain and no change in hamstring strength. The coach says she reaches second balls late in the last 20 minutes of matches."],
        ["Testing notes", "Jumps are measured before training, two days after a match, on the same device. The typical error for jump height in this squad is 1.0 cm."]
      ],
      table: {
        cap: "Weekly data over the past 6 weeks",
        head: ["Measure", "1", "2", "3", "4", "5", "6"],
        rows: [
          ["Matches", 1, 1, 1, 2, 2, 2],
          ["Session-RPE load (AU)", 2100, 2150, 2050, 2700, 2850, 2900],
          ["Total distance (km)", "26.0", "26.4", "25.8", "31.5", "32.0", "31.8"],
          ["High-speed running (m)", 1450, 1500, 1420, 1760, 1580, 1390],
          ["Countermovement jump (cm)", "34.1", "34.4", "33.9", "32.8", "31.6", "30.9"],
          ["Average sleep (h/night)", "7.8", "7.7", "7.9", "6.9", "6.5", "6.3"]
        ],
        note: "AU = arbitrary units (session RPE x minutes). Weeks 1-3 are the baseline."
      },
      qs: [
        { id: "case1-1", d: "4D", q: "Which of the following best describes weeks 4 through 6?",
          o: ["Internal load rises while high-speed running falls.", "Internal load falls while high-speed running rises.", "Internal load and high-speed running both rise."], a: 0,
          why: "Session-RPE load, an internal load measure, climbs from 2700 to 2900 AU while high-speed running drops from 1760 to 1390 m. She reports more effort for less fast running." },
        { id: "case1-2", d: "3D", q: "How should the sport scientist interpret the week 6 jump height compared with baseline?",
          o: ["The change is within normal measurement error.", "The change is larger than the typical error.", "The change cannot be judged from jump height."], a: 1,
          why: "The baseline average is about 34.1 cm, so week 6 is about 3.2 cm (9%) lower. That is roughly three times the 1.0 cm typical error, so it is unlikely to be noise alone." },
        { id: "case1-3", d: "1A", q: "What is the most likely explanation for the athlete's current condition?",
          o: ["detraining from reduced match exposure", "recurrence of the hamstring strain", "accumulated fatigue with limited recovery"], a: 2,
          why: "Matches and load rose, sleep fell, and jump height declined steadily. Exposure increased, so detraining does not fit, and the physiotherapist found no pain or strength change." },
        { id: "case1-4", d: "1C", q: "Which action should the sport scientist recommend first?",
          o: ["agree with staff to reduce load and address sleep", "add high-speed sessions to restore running output", "stop all training until jump height is at baseline"], a: 0,
          why: "Reducing load between matches and improving sleep target the likely causes, and the decision belongs to the whole staff. Extra high-speed work adds fatigue, and stopping completely is not supported by the findings." },
        { id: "case1-5", d: "3D", q: "Which additional measure would best show whether the athlete has changed her jump strategy?",
          o: ["body mass", "time to takeoff", "resting heart rate"], a: 1,
          why: "Time to takeoff, taken from a force platform, describes how the jump was produced. Athletes can alter timing to protect jump height, so it adds information the height alone misses." },
        { id: "case1-6", d: "4F", q: "The coach asks whether the data prove that she will injure her hamstring again. What is the best response?",
          o: ["The data confirm that a hamstring injury is likely within weeks.", "The data show no concern because her strength is unchanged.", "The data suggest reduced readiness but cannot predict an injury."], a: 2,
          why: "Monitoring data can flag a change worth acting on. They cannot tell with certainty whether one person will be injured, and saying so is part of using data responsibly." }
      ]
    }
  ]
};

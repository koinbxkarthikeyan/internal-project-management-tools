/** The QA team: the people whose Team is "QA", "QA Team", "Quality Assurance" or "Testing". They test what is handed to them as Ready for QA and mark it Done. */
export const isQaTeam = (team?: string | null): boolean => /^(qa|quality assurance|testing)( team)?$/i.test((team ?? "").replace(/\s+/g, " ").trim());

/** A team that builds the work (developers, designers, DevOps…): any team except QA, Product and Marketing, which review, plan and promote it. A person with no team is not one. */
export const isBuilderTeam = (team?: string | null): boolean => !!(team ?? "").trim() && !isQaTeam(team) && !/^(product|marketing)( team)?$/i.test((team ?? "").replace(/\s+/g, " ").trim());

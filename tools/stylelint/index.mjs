import maxFileLines from "./max-file-lines.mjs";
import spacingRules from "./spacing-rules.mjs";
import tokenBoundary from "./token-boundary.mjs";

export default [...spacingRules, tokenBoundary, maxFileLines];

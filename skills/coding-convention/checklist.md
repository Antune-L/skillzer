1. Detect duplication:
   - Similar logic across multiple files
   - Same data transformations
   - Same API calls with minor variations
2. Prefer:
   - Extracting a pure utility
   - Generic React hook if used repeatedly
   - Composition over complex configuration
3. Avoid:
   - Premature generics
   - Abstractions with a single caller
   - Homegrown "framework" patterns
   - Unnecessary comments, especially on self-explanatory code
4. Optimize readability:
   - Explicit names
   - Early returns
   - Short functions
   - Useful types (no "cosmetic" types)
   - **No nested ternaries**: if more than one level of `? :`, extract to intermediate variable, early return, or `if/else`
5. Check boundaries:
   - Localize recognized application-owned messages at the display boundary when the API or stored errors use another language; keep the wire contract, user content and raw diagnostics, so historical records are translated too
   - A configured value that overrides validated external data (a URL) goes through the same validation, and so does the final derived value

## Output

- Minimal refactor proposal (concrete diff).
- Justification in 3–5 lines max (DRY, readability, reduced surface).

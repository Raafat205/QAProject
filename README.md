# Automated Code Quality Checker (SWE314)

A simple, browser-only Java static code quality checker built with Vite + vanilla TypeScript.

## Setup & Commands

```bash
npm install
npm run dev      # Start local dev server
npm run build    # Type-check and build single-file dist/index.html
```

After running `npm run build`, you can double-click `dist/index.html` directly — no server required.

## Project Structure

```text
src/
├── main.ts                      # Application bootstrap
├── core/
│   ├── types.ts                 # Shared domain types
│   ├── rules.ts                 # Rule catalog & makeDefect helper
│   ├── cleaner.ts               # Line normalization, comment/literal stripping (SYN03)
│   └── analyzer.ts              # Orchestrates cleaner, checkers, sorting, and scoring
├── checkers/
│   ├── index.ts                 # Ordered checker registry
│   ├── syntaxChecker.ts         # SYN01–SYN05
│   ├── variableChecker.ts       # VAR01–VAR04 & scope tracking
│   ├── variableTypeChecks.ts    # VAR05–VAR06 type & conversion checks
│   ├── logicChecker.ts          # LOG01–LOG07
│   └── qualityChecker.ts        # QUA01–QUA06
├── data/
│   └── samples.ts               # Sample metadata & embedded Java snippets
├── utils/
│   ├── javaHelpers.ts           # Shared keywords & line/brace helpers
│   ├── scoring.ts               # Score grading, penalties, sorting & grouping
│   └── dom.ts                   # DOM, escaping, debounce & download helpers
├── ui/
│   ├── app.ts                   # Controller wiring state, views & events
│   ├── elements.ts              # Typed DOM references
│   ├── state.ts                 # Explicit UI state model
│   ├── summaryView.ts           # Score, grade, KPIs & category breakdown bars
│   ├── defectsView.ts           # Table & grouped defect views
│   ├── codeView.ts              # Line-numbered code view & highlighting
│   ├── rulesView.ts             # Categorized rules catalog view
│   └── reportExport.ts          # Structured HTML & JSON report exports
└── styles/
    └── main.css                 # Sectioned stylesheet
```

## Rules

| ID | Category | Severity | Description |
|----|----------|----------|-------------|
| `SYN01` | Syntax | HIGH | Missing semicolon |
| `SYN02` | Syntax | HIGH | Unclosed parentheses, brackets, or braces |
| `SYN03` | Syntax | HIGH | Unclosed string/char quote or unterminated block comment |
| `SYN04` | Syntax | HIGH | Invalid declaration (digit-prefixed name, missing return type, reserved keyword name) |
| `SYN05` | Syntax | HIGH | Invalid or unrecognized syntax (plain text or non-Java lines) |
| `VAR01` | Variables | MEDIUM | Unused local variable |
| `VAR02` | Variables | HIGH | Undefined variable |
| `VAR03` | Variables | HIGH | Uninitialized variable used before assignment |
| `VAR04` | Variables | LOW | Unused private field or method parameter |
| `VAR05` | Variables | HIGH | Incorrect variable type assignment |
| `VAR06` | Variables | MEDIUM | Unsafe narrowing type conversion |
| `LOG01` | Logic | HIGH | Incorrect conditional expression (`=` in if/while, String `==`, `if(true)`, `x == x`) |
| `LOG02` | Logic | MEDIUM | Dead code after `return`, `break`, `continue`, or `throw` |
| `LOG03` | Logic | MEDIUM | Empty conditional branch or loop |
| `LOG04` | Logic | HIGH | Infinite loop (`while(true)` / `for(;;)` with no exit) |
| `LOG05` | Logic | HIGH | Missing `return` statement in non-void method |
| `LOG06` | Logic | HIGH | Incorrect loop condition (`<= .length`, inverted bounds) |
| `LOG07` | Logic | HIGH | Possible division or modulo by zero |
| `QUA01` | Quality | LOW | Duplicate code block (4+ consecutive lines) |
| `QUA02` | Quality | LOW | Missing or insufficient comments/documentation |
| `QUA03` | Quality | LOW | Poor naming convention |
| `QUA04` | Quality | MEDIUM | Excessive nested conditions (depth > 3) |
| `QUA05` | Quality | MEDIUM | Function too long (> 30 lines) |
| `QUA06` | Quality | MEDIUM | Too many function parameters (> 5) |

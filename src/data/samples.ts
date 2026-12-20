export interface SampleEntry {
  id: string;
  label: string;
  fileName: string;
  description: string;
  code: string;
}

/**
 * Embedded Java sample snippets for the "Load sample" dropdown.
 * Mirrors the files inside the samples/ folder.
 */
export const SAMPLES: Record<string, string> = {
  SyntaxBugs: `/**
 * Sample demonstrating Syntax and Compilation defects (SYN01-SYN04).
 */
public class SyntaxBugs {
    // SYN04: invalid identifier starting with a digit
    private int 2count = 0;

    // SYN04: reserved Java keyword used as variable name
    private int class = 10;

    // SYN04: method missing a return type
    public computeTotal(int price, int qty) {
        int total = price * qty
        System.out.println(total) // SYN01: missing semicolons
    }

    /**
     * Checks quotes, delimiters, and block comments.
     */
    public void brokenTokens() {
        String message = "Hello world;
        char letter = 'a;
        int[] values = new int[3;
        if (values[0] == 0) {
            System.out.println(message);
        /* unterminated block comment
    }
}
`,

  VariableBugs: `/**
 * Sample demonstrating Variable and Data Handling defects (VAR01-VAR06).
 */
public class VariableBugs {
    // VAR04: unused private field
    private int unusedField = 99;

    /**
     * Demonstrates unused, undefined, uninitialized, mistyped, and narrowed variables.
     */
    public int checkAll(int usedParam, int unusedParam) {
        // VAR01: unused local variable
        int tempValue = 42;

        // VAR03: uninitialized variable used before assignment
        int total;
        int doubled = total * 2;

        // VAR02: undefined variable
        int result = doubled + missingValue + usedParam;

        // VAR05: incorrect variable types
        int badInt = "hello";
        String badStr = 123;
        boolean badBool = 1;

        // VAR06: unsafe type conversions
        int truncated = 3.5;
        double ratio = 9.75;
        int fromDouble = ratio;
        int casted = (int) ratio;

        return result + badInt + badStr.length() + (badBool ? 1 : 0) + truncated + fromDouble + casted;
    }
}
`,

  LogicBugs: `/**
 * Sample demonstrating Logic and Programming defects (LOG01-LOG07).
 */
public class LogicBugs {
    /**
     * Checks flawed conditions, dead code, empty branches, and division by zero.
     */
    public int checkConditions(int value, String name, int[] items) {
        // LOG01: assignment inside if
        if (value = 5) {
            value++;
        }

        // LOG01: String compared with ==
        if (name == "admin") {
            value++;
        }

        // LOG01: constant condition
        if (true) {
            value++;
        }

        // LOG01: self-comparison
        if (value == value) {
            value++;
        }

        // LOG03: empty conditional branch and trailing semicolon
        if (value > 10) {}
        if (value < 0);

        // LOG06: off-by-one and inverted loop conditions
        for (int i = 0; i <= items.length; i++) {
            value += items[i];
        }
        for (int i = 0; i > 10; i++) {
            value++;
        }

        // LOG07: division by zero (literal and variable assigned 0)
        int divisor = 0;
        int safeA = value / 0;
        int safeB = value % divisor;

        // LOG02: dead code after return
        return value + safeA + safeB;
        System.out.println("Unreachable");
    }

    /**
     * Demonstrates an infinite loop with no exit statement.
     */
    public void spinForever() {
        // LOG04: infinite loop
        while (true) {
            System.out.println("Still running");
        }
    }

    /**
     * Demonstrates a non-void method missing a return statement.
     */
    public int forgotReturn(int number) {
        int doubled = number * 2;
        System.out.println(doubled);
    }
}
`,

  QualityBugs: `public class bad_class_name {
    private static final int maxSize = 100;

    public int Bad_Method_Name(int a, int b, int c, int d, int e, int f) {
        int x = a + b + c + d + e + f;
        int my_bad_var = x + maxSize;
        if (x > 0) {
            if (my_bad_var > 0) {
                if (a > 0) {
                    if (b > 0) {
                        System.out.println("Deep nesting");
                    }
                }
            }
        }
        int stepOne = x + 1;
        int stepTwo = stepOne + 2;
        int stepThree = stepTwo + 3;
        int stepFour = stepThree + 4;
        int checkOne = stepFour + 1;
        int checkTwo = checkOne + 2;
        int checkThree = checkTwo + 3;
        int checkFour = checkThree + 4;
        int alpha = checkFour + 1;
        int beta = alpha + 2;
        int gamma = beta + 3;
        int delta = gamma + 4;
        int epsilon = delta + 5;
        int zeta = epsilon + 6;
        int eta = zeta + 7;
        int theta = eta + 8;
        int iota = theta + 9;
        return iota;
    }

    public int duplicateDemo(int x) {
        int stepOne = x + 1;
        int stepTwo = stepOne + 2;
        int stepThree = stepTwo + 3;
        int stepFour = stepThree + 4;
        return stepFour;
    }
}
`,

  Clean: `/**
 * Well-structured, cleanly documented sample class.
 * Should produce zero defects from the analyzer.
 */
public class Clean {
    /** Maximum allowed discount percentage. */
    private static final int MAX_DISCOUNT_PERCENT = 50;

    /** Default tax rate applied to orders. */
    private double taxRate = 0.15;

    /**
     * Computes the final order total after discount and tax.
     */
    public double calculateTotal(double subtotal, int discountPercent) {
        int clampedDiscount = discountPercent;
        if (clampedDiscount > MAX_DISCOUNT_PERCENT) {
            clampedDiscount = MAX_DISCOUNT_PERCENT;
        }
        if (clampedDiscount < 0) {
            clampedDiscount = 0;
        }
        double discounted = subtotal - (subtotal * clampedDiscount / 100.0);
        return discounted + (discounted * taxRate);
    }

    /**
     * Sums all elements in the given integer array.
     */
    public int sumArray(int[] numbers) {
        int total = 0;
        for (int i = 0; i < numbers.length; i++) {
            total += numbers[i];
        }
        return total;
    }

    /**
     * Checks whether the provided role name matches administrator.
     */
    public boolean isAdmin(String role) {
        return role != null && role.equals("admin");
    }

    /**
     * Program entry point demonstrating clean usage.
     */
    public static void main(String[] args) {
        Clean clean = new Clean();
        int[] scores = {10, 20, 30};
        double total = clean.calculateTotal(100.0, 10);
        int sum = clean.sumArray(scores);
        boolean admin = clean.isAdmin("user");
        System.out.println(total + sum + (admin ? 1 : 0));
    }
}
`,

  Mixed: `public class mixed_demo {
    private static final int badConst = 10;
    private int unusedPrivate = 5;
    private int 9badName = 1;
    private int return = 2;

    public missingReturnType(int alpha) {
        int brokenSemi = alpha + 1
        System.out.println(brokenSemi);
    }

    public int Terrible_Method(int p1, int p2, int p3, int p4, int p5, int unusedParam) {
        int q = p1 + p2 + p3 + p4 + p5;
        int unusedLocal = 77;
        int uninitVar;
        int calc = uninitVar + unknownVar + q + badConst;
        int wrongInt = "text";
        String wrongStr = 42;
        boolean wrongBool = 0;
        int narrowLit = 4.7;
        double dblVal = 8.2;
        int narrowCast = (int) dblVal;
        if (calc = 10) {
            calc++;
        }
        String label = "ok";
        if (label == "ok") {
            calc++;
        }
        if (true) {
            calc++;
        }
        if (calc == calc) {
            calc++;
        }
        if (calc > 0) {}
        if (calc > 1) {
            if (calc > 2) {
                if (calc > 3) {
                    if (calc > 4) {
                        System.out.println("Nested too deep");
                    }
                }
            }
        }
        int dupA = calc + 1;
        int dupB = dupA + 2;
        int dupC = dupB + 3;
        int dupD = dupC + 4;
        int[] arr = new int[3];
        for (int i = 0; i <= arr.length; i++) {
            arr[0] = dupD;
        }
        int zero = 0;
        int boom = dupD / 0;
        int boomTwo = dupD % zero;
        String unclosed = "oops;
        return boom + boomTwo + wrongInt + wrongStr.length() + (wrongBool ? 1 : 0) + narrowLit + narrowCast + arr[0];
        System.out.println("Dead line");
    }

    public int duplicateHelper(int calc) {
        int dupA = calc + 1;
        int dupB = dupA + 2;
        int dupC = dupB + 3;
        int dupD = dupC + 4;
        System.out.println(dupD);
    }

    public void infiniteRunner() {
        while (true) {
            System.out.println("Forever");
        }
        if (1 == 2) {
            System.out.println("Never");
        /* unclosed block comment
    }
}
`,
};

/** Ordered sample catalog used to populate the UI dropdown from a single source of truth. */
export const SAMPLE_ENTRIES: readonly SampleEntry[] = [
  { id: 'SyntaxBugs', label: 'SyntaxBugs.java', fileName: 'SyntaxBugs.java', description: 'SYN01–SYN04', code: SAMPLES.SyntaxBugs },
  { id: 'VariableBugs', label: 'VariableBugs.java', fileName: 'VariableBugs.java', description: 'VAR01–VAR06', code: SAMPLES.VariableBugs },
  { id: 'LogicBugs', label: 'LogicBugs.java', fileName: 'LogicBugs.java', description: 'LOG01–LOG07', code: SAMPLES.LogicBugs },
  { id: 'QualityBugs', label: 'QualityBugs.java', fileName: 'QualityBugs.java', description: 'QUA01–QUA06', code: SAMPLES.QualityBugs },
  { id: 'Clean', label: 'Clean.java', fileName: 'Clean.java', description: '0 defects', code: SAMPLES.Clean },
  { id: 'Mixed', label: 'Mixed.java (25+ defects)', fileName: 'Mixed.java', description: 'All categories', code: SAMPLES.Mixed },
];

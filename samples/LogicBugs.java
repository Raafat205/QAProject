/**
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

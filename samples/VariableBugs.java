/**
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

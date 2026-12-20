/**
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

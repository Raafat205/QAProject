/**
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

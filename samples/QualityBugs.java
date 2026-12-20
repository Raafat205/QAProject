public class bad_class_name {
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

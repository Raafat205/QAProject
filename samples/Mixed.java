public class mixed_demo {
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

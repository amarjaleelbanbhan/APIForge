export interface SampleContract {
  id: string;
  name: string;
  fileName: string;
  description: string;
  /** Whether the sample is expected to compile without errors (verified by tests). */
  valid: boolean;
  source: string;
}

const STUDENTS = `// Student management API: CRUD over a student resource.
API University VERSION "1.0.0" DESCRIPTION "Student records for a university registry"

MODEL Student {
    DESCRIPTION "A registered student"
    FIELD id STRING REQUIRED
    FIELD name STRING REQUIRED MIN_LENGTH 2 MAX_LENGTH 80
    FIELD email STRING EMAIL REQUIRED
    FIELD age INTEGER RANGE 16 TO 60
    FIELD role STRING ENUM ["student", "teacher", "admin"]
}

ENDPOINT ListStudents {
    METHOD GET
    PATH "/students"
    DESCRIPTION "List students, one page at a time"

    QUERY page INTEGER RANGE 1 TO 1000
    QUERY pageSize INTEGER RANGE 1 TO 100

    RESPONSE 200 ARRAY {
        FIELD id STRING REQUIRED
        FIELD name STRING REQUIRED
    }
}

ENDPOINT CreateStudent {
    METHOD POST
    PATH "/students"

    FIELD name STRING REQUIRED MIN_LENGTH 2 MAX_LENGTH 80
    FIELD email STRING EMAIL REQUIRED
    FIELD age INTEGER RANGE 16 TO 60

    RESPONSE 201 {
        FIELD student Student REQUIRED
    }
    RESPONSE 422 DESCRIPTION "Validation failed"
}

ENDPOINT GetStudent {
    METHOD GET
    PATH "/students/{studentId}"

    PARAM studentId STRING REQUIRED

    RESPONSE 200 {
        FIELD id STRING REQUIRED
        FIELD name STRING REQUIRED
        FIELD email STRING EMAIL REQUIRED
    }
    RESPONSE 404
}

ENDPOINT UpdateStudent {
    METHOD PATCH
    PATH "/students/{studentId}"

    PARAM studentId STRING REQUIRED

    FIELD name STRING MIN_LENGTH 2 MAX_LENGTH 80
    FIELD email STRING EMAIL
    FIELD age INTEGER RANGE 16 TO 60

    RESPONSE 200 {
        FIELD student Student REQUIRED
    }
    RESPONSE 404
}

ENDPOINT DeleteStudent {
    METHOD DELETE
    PATH "/students/{studentId}"

    PARAM studentId STRING REQUIRED

    RESPONSE 204
    RESPONSE 404
}
`;

const AUTH = `// Authentication contract. APIForge describes the shape of these requests and
// responses only; it does not implement authentication.
API AuthService VERSION "2.1.0"

MODEL TokenPair {
    FIELD accessToken STRING REQUIRED MIN_LENGTH 20
    FIELD refreshToken STRING REQUIRED MIN_LENGTH 20
    FIELD tokenType STRING REQUIRED ENUM ["Bearer"]
    FIELD expiresIn INTEGER REQUIRED RANGE 60 TO 86400 DESCRIPTION "Seconds until the access token expires"
}

ENDPOINT Register {
    METHOD POST
    PATH "/auth/register"

    FIELD email STRING EMAIL REQUIRED MAX_LENGTH 254
    FIELD password STRING REQUIRED MIN_LENGTH 12 MAX_LENGTH 128
    FIELD displayName STRING MIN_LENGTH 1 MAX_LENGTH 50
    FIELD acceptTerms BOOLEAN REQUIRED

    RESPONSE 201 {
        FIELD userId STRING REQUIRED
        FIELD email STRING EMAIL REQUIRED
    }
    RESPONSE 409 DESCRIPTION "Email already registered"
}

ENDPOINT Login {
    METHOD POST
    PATH "/auth/login"

    FIELD email STRING EMAIL REQUIRED
    FIELD password STRING REQUIRED MIN_LENGTH 1

    RESPONSE 200 {
        FIELD tokens TokenPair REQUIRED
    }
    RESPONSE 401 DESCRIPTION "Invalid credentials"
}

ENDPOINT RefreshToken {
    METHOD POST
    PATH "/auth/refresh"

    FIELD refreshToken STRING REQUIRED MIN_LENGTH 20

    RESPONSE 200 {
        FIELD tokens TokenPair REQUIRED
    }
    RESPONSE 401
}
`;

const SHOP = `// E-commerce API: product catalogue, inventory and orders.
API Storefront VERSION "1.4.0"

MODEL Product {
    FIELD productId STRING REQUIRED MIN_LENGTH 8 MAX_LENGTH 32
    FIELD name STRING REQUIRED MAX_LENGTH 120
    FIELD price NUMBER REQUIRED RANGE 0 TO 100000 DESCRIPTION "Unit price in the store currency"
    FIELD currency STRING REQUIRED ENUM ["USD", "EUR", "PKR"]
    FIELD inStock INTEGER REQUIRED RANGE 0 TO 1000000
    FIELD tags ARRAY OF STRING MAX_ITEMS 10 MAX_LENGTH 24
}

ENDPOINT ListProducts {
    METHOD GET
    PATH "/products"

    QUERY category STRING MAX_LENGTH 40
    QUERY maxPrice NUMBER RANGE 0 TO 100000
    QUERY available BOOLEAN

    RESPONSE 200 ARRAY {
        FIELD product Product REQUIRED
    }
}

ENDPOINT GetProduct {
    METHOD GET
    PATH "/products/{productId}"

    PARAM productId STRING MIN_LENGTH 8 MAX_LENGTH 32

    RESPONSE 200 {
        FIELD product Product REQUIRED
    }
    RESPONSE 404
}

ENDPOINT UpdateInventory {
    METHOD PUT
    PATH "/products/{productId}/inventory"

    PARAM productId STRING MIN_LENGTH 8 MAX_LENGTH 32

    FIELD inStock INTEGER REQUIRED RANGE 0 TO 1000000
    FIELD reason STRING ENUM ["restock", "correction", "damage"]

    RESPONSE 200 {
        FIELD productId STRING REQUIRED
        FIELD inStock INTEGER REQUIRED
    }
}

ENDPOINT CreateOrder {
    METHOD POST
    PATH "/orders"

    FIELD customerEmail STRING EMAIL REQUIRED
    FIELD items ARRAY OF OBJECT {
        FIELD productId STRING REQUIRED MIN_LENGTH 8 MAX_LENGTH 32
        FIELD quantity INTEGER REQUIRED RANGE 1 TO 99
    } REQUIRED MIN_ITEMS 1 MAX_ITEMS 50
    FIELD shippingAddress OBJECT {
        FIELD line1 STRING REQUIRED MAX_LENGTH 100
        FIELD city STRING REQUIRED MAX_LENGTH 60
        FIELD postalCode STRING REQUIRED MIN_LENGTH 3 MAX_LENGTH 10
        FIELD country STRING REQUIRED MIN_LENGTH 2 MAX_LENGTH 2
    } REQUIRED
    FIELD couponCode STRING MAX_LENGTH 16

    RESPONSE 201 {
        FIELD orderId STRING REQUIRED
        FIELD status STRING REQUIRED ENUM ["pending", "paid"]
        FIELD total NUMBER REQUIRED RANGE 0 TO 5000000
    }
    RESPONSE 409 DESCRIPTION "Insufficient inventory"
}
`;

const BROKEN = `// This contract contains deliberate mistakes so you can explore diagnostics.
// Compile it, then click each problem to jump to its location.
API Broken VERSION "1.0"

ENDPOINT CreateStudent {
    METHOD POST
    PATH "/students"

    FIELD name STRING REQUIRED
    FIELD age INTEGER RANGE 80 TO 16
    FIELD email INTEGER EMAIL
    FIELD name STRING
    FIELD role STRING ENUM []

    RESPONSE 201
}

ENDPOINT GetStudent {
    METHOD FETCH
    PATH "/students/{studentId}"

    RESPONSE 700
}

ENDPOINT CreateStudent {
    METHOD POST
    PATH "/students/{id}/courses"

    PARAM courseId STRING
    FIELD course Course REQUIRED

    RESPONSE 201
}
`;

export const SAMPLES: SampleContract[] = [
  { id: "students", name: "Student management", fileName: "students.apif", description: "CRUD endpoints, a shared model, path and query parameters.", valid: true, source: STUDENTS },
  { id: "auth", name: "Authentication", fileName: "auth.apif", description: "Registration, login and token responses with email and length constraints.", valid: true, source: AUTH },
  { id: "storefront", name: "E-commerce", fileName: "storefront.apif", description: "Products, prices, inventory and orders with nested objects and arrays.", valid: true, source: SHOP },
  { id: "broken", name: "Diagnostics demo (invalid)", fileName: "broken.apif", description: "Deliberately invalid contract that triggers semantic errors.", valid: false, source: BROKEN },
];

export const NEW_CONTRACT_TEMPLATE = `API MyApi VERSION "1.0.0"

ENDPOINT GetHealth {
    METHOD GET
    PATH "/health"

    RESPONSE 200 {
        FIELD status STRING REQUIRED ENUM ["ok"]
    }
}
`;

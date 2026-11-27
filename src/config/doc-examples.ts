/** Examples shown in the documentation. Each is compiled by the test suite. */
export const DOC_EXAMPLES = {
  minimal: `API University VERSION "1.0.0"

ENDPOINT CreateStudent {
    METHOD POST
    PATH "/students"

    FIELD name STRING REQUIRED
    FIELD email STRING EMAIL REQUIRED
    FIELD age INTEGER RANGE 16 TO 60

    RESPONSE 201
}`,
  pathParams: `API University VERSION "1.0.0"

ENDPOINT GetStudent {
    METHOD GET
    PATH "/students/{studentId}"

    PARAM studentId STRING REQUIRED
    QUERY includeCourses BOOLEAN

    RESPONSE 200 {
        FIELD id STRING REQUIRED
        FIELD name STRING REQUIRED
        FIELD email STRING EMAIL REQUIRED
    }
    RESPONSE 404 DESCRIPTION "No such student"
}`,
  constraints: `API Accounts VERSION "1.0.0"

ENDPOINT CreateUser {
    METHOD POST
    PATH "/users"

    FIELD username STRING REQUIRED MIN_LENGTH 3 MAX_LENGTH 30
    FIELD email STRING EMAIL REQUIRED
    FIELD age INTEGER RANGE 16 TO 60
    FIELD rating NUMBER RANGE 0 TO 5
    FIELD role STRING ENUM ["admin", "student", "teacher"]
    FIELD newsletter BOOLEAN DESCRIPTION "Opt-in flag"

    RESPONSE 201
}`,
  nested: `API Shop VERSION "1.0.0"

MODEL Address {
    FIELD city STRING REQUIRED
    FIELD postalCode STRING MIN_LENGTH 3 MAX_LENGTH 10
}

ENDPOINT CreateOrder {
    METHOD POST
    PATH "/orders"

    FIELD shipping Address REQUIRED
    FIELD items ARRAY OF OBJECT {
        FIELD sku STRING REQUIRED
        FIELD quantity INTEGER REQUIRED RANGE 1 TO 99
    } REQUIRED MIN_ITEMS 1 MAX_ITEMS 20
    FIELD tags ARRAY OF STRING MAX_ITEMS 5 MAX_LENGTH 16

    RESPONSE 201 { FIELD orderId STRING REQUIRED }
}`,
  listResponse: `API Shop VERSION "1.0.0"

ENDPOINT ListProducts {
    METHOD GET
    PATH "/products"

    QUERY page INTEGER RANGE 1 TO 500

    RESPONSE 200 ARRAY {
        FIELD id STRING REQUIRED
        FIELD price NUMBER REQUIRED RANGE 0 TO 100000
    }
}`,
} as const;

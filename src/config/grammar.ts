/**
 * Formal grammar of the APIForge DSL (ISO 14977-style EBNF). This exact text is
 * shown in the in-app documentation and in docs/DSL_SPECIFICATION.md; a test
 * keeps the two in sync. The recursive-descent parser has one method per rule.
 */
export const GRAMMAR = `program        = api_decl , { model_decl | endpoint_decl } , EOF ;

api_decl       = "API" , IDENTIFIER , "VERSION" , STRING , [ "DESCRIPTION" , STRING ] ;

model_decl     = "MODEL" , IDENTIFIER , "{" , [ "DESCRIPTION" , STRING ] , { field_stmt } , "}" ;

endpoint_decl  = "ENDPOINT" , IDENTIFIER , "{" , endpoint_body , "}" ;
endpoint_body  = method_stmt , path_stmt , [ "DESCRIPTION" , STRING ] ,
                 { param_stmt | query_stmt } , { field_stmt } , { response_stmt } ;

method_stmt    = "METHOD" , IDENTIFIER ;          (* GET POST PUT PATCH DELETE HEAD OPTIONS *)
path_stmt      = "PATH" , STRING ;
param_stmt     = "PARAM" , IDENTIFIER , type , { modifier } ;
query_stmt     = "QUERY" , IDENTIFIER , type , { modifier } ;
field_stmt     = "FIELD" , IDENTIFIER , type , { modifier } ;
response_stmt  = "RESPONSE" , INTEGER , [ "DESCRIPTION" , STRING ] ,
                 [ [ "ARRAY" ] , object_block ] ;

type           = primitive_type
               | "OBJECT" , object_block
               | "ARRAY" , "OF" , type
               | IDENTIFIER ;                     (* name of a MODEL *)
primitive_type = "STRING" | "INTEGER" | "NUMBER" | "BOOLEAN" ;
object_block   = "{" , { field_stmt } , "}" ;

modifier       = "REQUIRED" | "OPTIONAL" | "EMAIL"
               | "RANGE" , number , "TO" , number
               | "MIN_LENGTH" , number | "MAX_LENGTH" , number
               | "MIN_ITEMS" , number | "MAX_ITEMS" , number
               | "ENUM" , "[" , [ literal , { "," , literal } ] , "]"
               | "DESCRIPTION" , STRING ;

literal        = STRING | number ;
number         = INTEGER | DECIMAL ;

(* Lexical rules *)
IDENTIFIER     = letter_ , { letter_ | digit } ;  (* not a keyword *)
INTEGER        = [ "-" ] , digit , { digit } ;
DECIMAL        = [ "-" ] , digit , { digit } , ( fraction , [ exponent ] | exponent ) ;
fraction       = "." , digit , { digit } ;
exponent       = ( "e" | "E" ) , [ "+" | "-" ] , digit , { digit } ;
STRING         = '"' , { character - ( '"' | "\\\\" | newline ) | escape } , '"' ;
escape         = "\\\\" , ( '"' | "\\\\" | "/" | "n" | "t" | "r" ) ;
letter_        = "A" .. "Z" | "a" .. "z" | "_" ;
digit          = "0" .. "9" ;
comment        = "//" , { character - newline } ;  (* ignored *)`;

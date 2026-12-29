// Run in Node >=22.18 (native TypeScript stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, signupSchema, forgotPasswordSchema, resetPasswordSchema } from "../src/features/auth/validations/authForm.ts";
import { problemSchema, defaultStarterCode, defaultRunnerTemplate } from "../src/features/problems/validations/problemForm.ts";

const creds = {email: "learner@example.test", password: "Example#123"};
const resolverOptions = {fields:{},shouldUseNativeValidation:false};
const signup = {...creds,name:"Demo Learner",confirmPassword:creds.password};
const problem = {
  title:"Demo Problem", description:"Add two numbers", difficulty:"EASY",
  createdByUuid:"11111111-1234-4567-8910-111111111111",
  starterCode:defaultStarterCode,runnerTemplate:defaultRunnerTemplate,
  testCases:[{input:{values:[1,2]},expectedOutput:3}],
};

test("login accepts valid credentials",()=>assert.deepEqual(loginSchema.parse(creds),creds));
test("login resolver retains friendly errors",async()=>{
  const result=await zodResolver(loginSchema)({email:"invalid",password:""},{},resolverOptions);
  assert.equal(result.errors.email.message,"Invalid email");
  assert.equal(result.errors.password.message,"Password is required");
});
test("signup accepts valid form",()=>assert.deepEqual(signupSchema.parse(signup),signup));
test("signup refuses mismatched password with field error",async()=>{
  const result=await zodResolver(signupSchema)({...signup,confirmPassword:"Mismatch#123"},{},resolverOptions);
  assert.equal(result.errors.confirmPassword.message,"Passwords do not match");
});
test("signup rejects weak password",()=>assert.equal(signupSchema.safeParse({...signup,password:"weak",confirmPassword:"weak"}).success,false));
test("forgot password email validation",()=>{
  assert.equal(forgotPasswordSchema.safeParse({email:creds.email}).success,true);
  assert.equal(forgotPasswordSchema.safeParse({email:"bad"}).success,false);
});
test("reset password confirmation validation",async()=>{
  assert.equal(resetPasswordSchema.safeParse({newPassword:creds.password,confirmPassword:creds.password}).success,true);
  const result=await zodResolver(resetPasswordSchema)({newPassword:creds.password,confirmPassword:"Mismatch#123"},{},resolverOptions);
  assert.equal(result.errors.confirmPassword.message,"Passwords don't match");
});
test("problem form accepts record input and retains defaults",async()=>{
  const result=await zodResolver(problemSchema)(problem,{},resolverOptions);
  assert.deepEqual(result.errors,{});
  assert.deepEqual(result.values.testCases,[{input:{values:[1,2]},expectedOutput:3,isSample:false,isHidden:false}]);
  assert.deepEqual(result.values.tags,[]);
  assert.equal(result.values.timeLimitSeconds,2);
  assert.equal(result.values.memoryLimitMB,256);
});
test("problem form supports legacy text input",()=>{
  const value=problemSchema.parse({...problem,testCases:[{inputText:"1 2",expectedOutputText:"3"}]});
  assert.equal(value.testCases[0].inputText,"1 2");
});
test("problem form rejects invalid record type and zero test cases",()=>{
  assert.equal(problemSchema.safeParse({...problem,testCases:[{input:42}]}).success,false);
  assert.equal(problemSchema.safeParse({...problem,testCases:[]}).success,false);
});

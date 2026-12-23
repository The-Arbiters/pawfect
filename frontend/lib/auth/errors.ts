/** Turns Cognito error names into messages a user can act on. */
export function friendlyAuthError(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  switch (name) {
    case "NotAuthorizedException":
      return "Incorrect email or password.";
    case "UserNotFoundException":
      return "No account found with this email.";
    case "UsernameExistsException":
      return "An account with this email already exists. Try logging in.";
    case "InvalidPasswordException":
      return "Password needs at least 8 characters, with upper and lower case letters, a number and a symbol.";
    case "CodeMismatchException":
      return "That code is not correct. Check the email and try again.";
    case "ExpiredCodeException":
      return "That code has expired. Request a new one.";
    case "LimitExceededException":
    case "TooManyRequestsException":
      return "Too many attempts. Wait a few minutes and try again.";
    default:
      return err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.";
  }
}

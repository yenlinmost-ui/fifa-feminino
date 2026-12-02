import { loginHtml } from "./loginHtml";
import "./login.css";

export default function LoginPage() {
  return <div data-testid="login-page" dangerouslySetInnerHTML={{ __html: loginHtml }} />;
}

import ReactDOM from "react-dom/client";
import { MetaMaskProvider } from "@metamask/sdk-react";
import App from "./App.tsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <MetaMaskProvider
    debug={false}
    sdkOptions={{
      checkInstallationImmediately: false,
      dappMetadata: {
        name: "Land Registry DApp",
        url: window.location.href,
      }
    }}
  >
    <App />
  </MetaMaskProvider>
);

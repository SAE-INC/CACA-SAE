import AppRoutes from "./app/routes";
import AuthProvider from "./features/auth/AuthProvider";
import WalletProvider from "./features/wallet/WalletProvider";

export default function App() {
  return (
    <AuthProvider>
      <WalletProvider>
        <AppRoutes />
      </WalletProvider>
    </AuthProvider>
  );
}

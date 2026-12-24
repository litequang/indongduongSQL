import { useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { AppVersion } from "./AppVersion";
export function Brand() {
  return (
    <div className="brand">
      <img
        className="brand-symbol"
        src="/icon.svg"
        alt=""
        width="44"
        height="44"
      />
      <div>
        <strong>Đông Dương</strong>
        <span>QUẢN LÝ XƯỞNG IN</span>
      </div>
    </div>
  );
}
export function AuthLayout({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(
    document.documentElement.classList.contains("dark"),
  );
  return (
    <main className="auth-layout">
      <button
        className="auth-theme-toggle"
        aria-label={dark ? "Bật giao diện sáng" : "Bật giao diện tối"}
        onClick={() => {
          document.documentElement.classList.toggle("dark", !dark);
          setDark(!dark);
          try {
            localStorage.setItem("idd.ui.theme", dark ? "light" : "dark");
          } catch {
            /* UI preference only. */
          }
        }}
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <section className="auth-story print-backdrop">
        <Brand />
        <div className="auth-story-content">
          <h1>
            Từ bản in
            <br />
            đến <span>thành phẩm.</span>
          </h1>
          <p>
            Theo dõi đơn hàng, điều phối lệnh in và quản lý giao hàng trong cùng
            một không gian.
          </p>
          <img src="/press.svg" alt="" width="740" height="456" />
        </div>
        <div className="ink-strip" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
      </section>
      <section className="auth-form-area">
        <div className="mobile-brand">
          <Brand />
        </div>
        <div className="auth-form-card">{children}</div>
        <p className="auth-copyright">
          In Đông Dương · <AppVersion />
        </p>
      </section>
    </main>
  );
}

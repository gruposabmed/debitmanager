import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Building2, LogIn, UserPlus } from "lucide-react";

export default function AuthPage() {
  const { user, signIn, signUp } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", fullName: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        const { error } = await signIn(form.email, form.password);
        if (error) throw error;
      } else {
        const { error } = await signUp(form.email, form.password, form.fullName);
        if (error) throw error;
        toast({ title: "Conta criada!", description: "Verifique seu e-mail para confirmar o cadastro." });
      }
    } catch (err: any) {
      toast({ variant: "destructive", title: "Erro", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12" style={{ background: "hsl(var(--sidebar-background))" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <Building2 className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <p className="text-white font-bold text-lg leading-none">CRM de Cobrança</p>
            <p className="text-xs" style={{ color: "hsl(var(--sidebar-foreground) / 0.6)" }}>SGG v3</p>
          </div>
        </div>
        <div>
          <h1 className="text-4xl font-bold text-white mb-4 leading-tight">
            Gestão de cobrança<br />ativa e inteligente
          </h1>
          <p className="text-base mb-8" style={{ color: "hsl(var(--sidebar-foreground) / 0.7)" }}>
            Ligações, WhatsApp e e-mail integrados com o SGG v3.<br />
            Visibilidade total da carteira, para todo o time.
          </p>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Títulos sincronizados", value: "em tempo real" },
              { label: "Canais de contato", value: "3" },
              { label: "Perfis de acesso", value: "3" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl p-4" style={{ background: "hsl(var(--sidebar-accent))" }}>
                <p className="text-2xl font-bold text-white">{s.value}</p>
                <p className="text-xs mt-1" style={{ color: "hsl(var(--sidebar-foreground) / 0.6)" }}>{s.label}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs" style={{ color: "hsl(var(--sidebar-foreground) / 0.4)" }}>
          © {new Date().getFullYear()} CRM SGG v3
        </p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Building2 className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground">CRM de Cobrança – SGG v3</span>
          </div>

          <h2 className="text-2xl font-bold text-foreground mb-1">
            {mode === "login" ? "Entrar na plataforma" : "Criar conta"}
          </h2>
          <p className="text-muted-foreground mb-8 text-sm">
            {mode === "login" ? "Acesse com suas credenciais." : "Preencha os dados para criar sua conta."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Nome completo</Label>
                <Input
                  id="fullName"
                  placeholder="Seu nome"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  required
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                minLength={6}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <span className="animate-pulse">Aguarde...</span>
              ) : mode === "login" ? (
                <><LogIn className="w-4 h-4 mr-2" /> Entrar</>
              ) : (
                <><UserPlus className="w-4 h-4 mr-2" /> Criar conta</>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>Não tem conta?{" "}
                <button onClick={() => setMode("register")} className="text-primary font-medium hover:underline">
                  Cadastre-se
                </button>
              </>
            ) : (
              <>Já tem conta?{" "}
                <button onClick={() => setMode("login")} className="text-primary font-medium hover:underline">
                  Entrar
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

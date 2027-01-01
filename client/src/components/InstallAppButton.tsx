import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    null
  );

  useEffect(() => {
    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const clearPrompt = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", clearPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", clearPrompt);
    };
  }, []);

  const install = async () => {
    if (!installPrompt) {
      toast("Install Cal SV from your browser menu", {
        description:
          "Choose ‘Add to Home Screen’ or ‘Install app’ to keep it close at hand.",
      });
      return;
    }
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") toast.success("Cal SV is installing");
    setInstallPrompt(null);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void install()}
      className="border-[color:var(--line)] bg-[color:var(--paper)] text-[color:var(--ink)]"
    >
      <Smartphone className="mr-2 h-3.5 w-3.5" />
      {installPrompt ? (
        <>
          <Download className="mr-1 h-3.5 w-3.5" /> Install
        </>
      ) : (
        "Add to phone"
      )}
    </Button>
  );
}

import type { Metadata } from "next";
import { Thread } from "@/components/QuestionThread";

export const metadata: Metadata = {
  title: "Votre conversation",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ token: string }> };

export default async function QuestionPage({ params }: Props) {
  const { token } = await params;
  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <header className="cat-head">
        <h1>Votre conversation avec Isolaine</h1>
        <p className="cat-intro">Retrouvez ici notre réponse et écrivez-nous à la suite. Gardez ce lien : il est personnel et ne doit pas être partagé.</p>
      </header>
      <Thread token={token.replace(/[^a-f0-9]/g, "").slice(0, 40)} />
    </div>
  );
}

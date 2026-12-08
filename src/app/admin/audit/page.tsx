import { requireAdminPage } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ScalePattern } from "@/components/ui/ScalePattern";

export default async function AdminAuditPage() {
  await requireAdminPage();
  const db = createAdminClient();

  const { data: journaux } = await db
    .from("journaux_audit")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div className="bg-lagune relative overflow-hidden rounded-[24px] border-t-2 border-t-[#D5A84B] p-6 text-white shadow-[0_18px_40px_-22px_rgba(11,42,30,0.4)]">
        <ScalePattern tone="dark" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
            2ACE · Traçabilité immuable
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Journal d'audit
          </h1>
          <p className="mt-1 text-xs text-white/75">
            Opérations administratives horodatées — aucun choix électoral ni
            jeton brut n'est jamais enregistré.
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {!journaux || journaux.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#5B6B62]">
              Aucune opération enregistrée pour le moment.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-[#F4F6F4]">
                  <tr className="border-b border-[rgba(18,61,43,0.10)] text-xs font-semibold uppercase tracking-wider text-[#5B6B62]">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Acteur</th>
                    <th className="px-4 py-3">Entité</th>
                    <th className="px-4 py-3">Détails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(18,61,43,0.08)]">
                  {journaux.map((j) => (
                    <tr
                      key={j.id}
                      className="transition-colors hover:bg-[#EAF2ED]/40"
                    >
                      <td className="tabular-stat whitespace-nowrap px-4 py-3 text-xs text-[#5B6B62]">
                        {new Date(j.created_at).toLocaleString("fr-FR")}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{j.action}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#123D2B]">
                        {j.acteur_email || "Système"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5B6B62]">
                        {j.entite}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#5B6B62]">
                        {JSON.stringify(j.details)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

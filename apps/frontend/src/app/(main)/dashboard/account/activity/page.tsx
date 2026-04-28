"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { type NavHistoryEntry, readNavHistory } from "@/app/(main)/dashboard/_components/track-dashboard-history";

export default function AccountActivityPage() {
  const [rows, setRows] = useState<NavHistoryEntry[]>([]);

  useEffect(() => {
    setRows(readNavHistory());
  }, []);

  return (
    <ErpShell
      title="Historique de navigation"
      description="Pages récemment consultées dans cette session (navigateur)."
    >
      <div className="max-w-3xl space-y-4">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dashboard/account/profile">← Profil</Link>
        </Button>
        <Card>
          <CardHeader>
            <CardTitle>Dernières visites</CardTitle>
            <CardDescription>Données stockées localement (session), jusqu’à 50 entrées.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date / heure</TableHead>
                  <TableHead>Chemin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2} className="text-muted-foreground text-center text-sm">
                      Aucune entrée pour l’instant — naviguez dans le tableau de bord.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r, i) => (
                    <TableRow key={`${r.path}-${r.at}-${i}`}>
                      <TableCell className="whitespace-nowrap text-muted-foreground text-xs">
                        {new Date(r.at).toLocaleString("fr-FR")}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{r.path}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </ErpShell>
  );
}

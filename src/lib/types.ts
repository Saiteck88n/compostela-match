import type { LucideIcon } from "lucide-react";

export type Modo = "pie" | "bici";
export type Ritmo = "tranquilo" | "moderado" | "rapido";
export type Viaje = "solo" | "grupo";
export type Parada = "comer" | "beber" | "fotos" | "historia";

export type Profile = {
  viaje: Viaje;
  modo: Modo;
  ritmo: Ritmo;
  paradas: Parada[];
  dias: number;
  etapa: number;
};

export type Poi = { n: string; i: LucideIcon };

export type Stage = {
  id: number;
  from: string;
  to: string;
  km: number;
  terrain: string;
  pois: Poi[];
};

export type RecoCategoria = "alojamiento" | "restaurantes" | "ocio";

export type Reco = {
  nombre: string;
  tipo: string;
  precio: string;
  rating: number;
};

export type Recomendaciones = Record<RecoCategoria, Reco[]>;

export type Persona = {
  id: number;
  nombre: string;
  edad: number;
  modo: Modo;
  ritmo: Ritmo;
  etapa: number;
  bio: string;
  color: string;
};

export type Grupo = {
  id: number;
  nombre: string;
  modo: Modo;
  ritmo: Ritmo;
  etapa: number;
  /** Fecha de inicio en ISO ("2026-09-12"). Usa formatFecha() para mostrarla. */
  fecha: string;
  plazasTotal: number;
  plazasOcupadas: number;
  descripcion: string;
  miembros: string[];
};

export type TabKey = "perfil" | "ruta" | "descubre" | "grupos";

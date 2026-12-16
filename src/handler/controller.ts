import { ConsultaService, filtrosCatalogoSchema, filtrosMunicipioSchema } from '@poseidon/core';
import { paginado, query } from '../api/shared/controller.js';
import type { Route } from '../api/shared/handler.js';

export const routes: Route[] = [
  {
    method: 'GET',
    path: '/v1/catalogos/municipios',
    rol: 'consulta',
    handle: async (c) => paginado(await new ConsultaService(c.repos).municipios(query(c, filtrosMunicipioSchema))),
  },
  {
    method: 'GET',
    path: '/v1/catalogos/{categoria}',
    rol: 'consulta',
    handle: async (c) =>
      paginado(await new ConsultaService(c.repos).catalogo(c.params.categoria!, query(c, filtrosCatalogoSchema))),
  },
];

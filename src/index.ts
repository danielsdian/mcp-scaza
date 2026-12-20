#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-imobiliarias
import { iniciar } from "@mcp-imobiliarias/core/entrada.js";
import { loadScazaConfig } from "./config.js";
import { fabricaScaza, SCAZA_SERVER_NAME } from "./server.js";

iniciar(SCAZA_SERVER_NAME, () => ({ criar: fabricaScaza(loadScazaConfig()), summary: "Somente leitura." }));

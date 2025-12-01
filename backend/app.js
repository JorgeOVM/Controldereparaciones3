import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';

const app = express();
const PORT = 5000;
const JWT_SECRET = 'mi_clave_secreta'; // Luego pasarlo a variables de entorno

app.use(cors());
app.use(bodyParser.json());

// LOGIN SIN ENCRIPTAR
app.post('/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    // Buscar usuario por nombre
    const result = await pool.query(
      "SELECT * FROM users WHERE username = $1",
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Usuario no existe' });
    }

    const user = result.rows[0];

    // VERIFICAR CONTRASEÑA EN TEXTO PLANO
    if (password !== user.password) {
      return res.status(401).json({ message: 'Contraseña incorrecta' });
    }

    // Crear token
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role
      }
    });

  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).json({ message: 'Error interno en el servidor' });
  }
});

// GET /vehicles/:plate
app.get("/vehicles/:plate", async (req, res) => {
  try {
    const { plate } = req.params;

    const result = await pool.query(`
      SELECT 
        v.*, 
        o.id as owner_id, o.cedula, o.name, o.phone, o.address
      FROM vehicles v
      JOIN owners o ON v.owner_id = o.id
      WHERE UPPER(TRIM(v.plate)) = UPPER(TRIM($1))
    `, [plate]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Vehículo no encontrado" });
    }

    const row = result.rows[0];

    res.json({
      vehicle: {
        id: row.id,
        plate: row.plate,
        brand: row.brand,
        model: row.model,
        year: row.year,
        bin: row.bin,
        color: row.color,
        ownerId: row.owner_id
      },
      owner: {
        id: row.owner_id,
        cedula: row.cedula,
        name: row.name,
        phone: row.phone,
        address: row.address
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error interno" });
  }
});


// ENDPOINT POST PARA REGISTRAR REPARACIONES
app.post("/repairs", async (req, res) => {
  try {
    const { owner, vehicle, repairData, supplies } = req.body;

    let ownerId;
    let vehicleId;

    // 1. Buscar vehículo por placa
    const vehicleQuery = await pool.query(
      "SELECT id, owner_id FROM vehicles WHERE plate = $1",
      [vehicle.plate]
    );

    if (vehicleQuery.rows.length === 0) {
      // Vehículo nuevo → verificar si propietario existe
      const ownerQuery = await pool.query(
        "SELECT id FROM owners WHERE cedula = $1",
        [owner.cedula]
      );

      if (ownerQuery.rows.length === 0) {
        // Crear propietario
        const insertOwner = await pool.query(
          `INSERT INTO owners (cedula, name, phone, address)
           VALUES ($1,$2,$3,$4) RETURNING id`,
          [owner.cedula, owner.name, owner.phone, owner.address]
        );
        ownerId = insertOwner.rows[0].id;
      } else {
        ownerId = ownerQuery.rows[0].id;
      }

      // Crear vehículo
      const insertVehicle = await pool.query(
        `INSERT INTO vehicles (plate, brand, model, year, bin, color, owner_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [
          vehicle.plate,
          vehicle.brand,
          vehicle.model,
          vehicle.year,
          vehicle.bin,
          vehicle.color,
          ownerId
        ]
      );
      vehicleId = insertVehicle.rows[0].id;

    } else {
      // Vehículo ya existe
      vehicleId = vehicleQuery.rows[0].id;
      ownerId = vehicleQuery.rows[0].owner_id;
    }

    // 2. Insertar reparación
    const insertRepair = await pool.query(
      `INSERT INTO repairs (vehicle_id, entry_date, problem, technician, notes)
       VALUES ($1, NOW(), $2, $3, $4) RETURNING id`,
      [vehicleId, repairData.problem, repairData.technician, repairData.notes]
    );

    const repairId = insertRepair.rows[0].id;

    // 3. Insertar insumos
    if (supplies && supplies.length > 0) {
      for (const s of supplies) {
        await pool.query(
          `INSERT INTO supplies (repair_id, name, quantity, unit, cost)
           VALUES ($1,$2,$3,$4,$5)`,
          [repairId, s.name, s.quantity, s.unit, s.cost]
        );
      }
    }

    res.json({ ok: true, repairId });

  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Error al guardar reparación" });
  }
});


// GET /repairs → devuelve reparaciones con campos correctos, incluyendo INSUMOS y EVIDENCIAS
app.get("/repairs", async (req, res) => {
  try {
    console.log("--- 🛠️ INICIANDO ENDPOINT: GET /repairs (COMPLETO) ---");

    // 1. Obtener datos de reparaciones principales (Repairs, Vehicles, Owners)
    const repairResult = await pool.query(`
      SELECT
        r.id, r.vehicle_id, r.technician, r.problem, r.notes, r.solution, r.status, r.entry_date, r.exit_date,
        v.id as vehicle_id_real, v.plate, v.brand, v.model, v.year, v.color, v.bin, v.owner_id as vehicle_owner_id,
        o.id as owner_id, o.name as owner_name, o.cedula, o.phone, o.address
      FROM repairs r
      JOIN vehicles v ON r.vehicle_id = v.id
      JOIN owners o ON v.owner_id = o.id
      ORDER BY r.id DESC
    `);

    const repairs = repairResult.rows;
    const repairIds = repairs.map(r => r.id);

    console.log(`[LOG] Reparaciones principales encontradas: ${repairs.length}`);
    
    let suppliesMap = {};
    let evidencesMap = {}; // Inicializamos el mapa para Evidencias

    if (repairIds.length > 0) {
      
      // 2. CONSULTA Y MAPEO DE INSUMOS (SUPPLIES)
      console.log("--- CONSULTANDO INSUMOS (SUPPLIES) ---");
      const suppliesResult = await pool.query(`
        SELECT id, repair_id, name, quantity, unit, cost
        FROM supplies
        WHERE repair_id = ANY($1::int[]) 
      `, [repairIds]);

      suppliesResult.rows.forEach(s => {
        if (!suppliesMap[s.repair_id]) suppliesMap[s.repair_id] = [];
        suppliesMap[s.repair_id].push({
          id: s.id,
          name: s.name,
          quantity: s.quantity,
          unit: s.unit,
          cost: parseFloat(s.cost) || 0,
        });
      });
      console.log(`[LOG] Total de insumos adjuntados: ${suppliesResult.rows.length}`);


      // 3. CONSULTA Y MAPEO DE EVIDENCIAS (EVIDENCES)
      console.log("--- CONSULTANDO EVIDENCIAS (EVIDENCES) ---");
      const evidencesResult = await pool.query(`
        SELECT id, repair_id, type, url, description, uploaded_at
        FROM evidences
        WHERE repair_id = ANY($1::int[]) 
      `, [repairIds]);

      evidencesResult.rows.forEach(e => {
        if (!evidencesMap[e.repair_id]) evidencesMap[e.repair_id] = [];
        evidencesMap[e.repair_id].push({
          id: e.id,
          type: e.type,
          url: e.url,
          description: e.description,
          uploadedAt: e.uploaded_at, // Usar camelCase para el frontend
        });
      });
      console.log(`[LOG] Total de evidencias adjuntadas: ${evidencesResult.rows.length}`);
    }

    // 4. Formatear y ADJUNTAR Insumos y Evidencias a cada reparación
    const formattedRepairs = repairs.map(r => {
      const repairId = r.id;
      const attachedSupplies = suppliesMap[repairId] || [];
      const attachedEvidences = evidencesMap[repairId] || [];

      const formattedRepair = {
        id: repairId,
        vehicle: {
          id: r.vehicle_id_real,
          plate: r.plate,
          brand: r.brand,
          model: r.model,
          year: r.year,
          color: r.color,
          bin: r.bin,
          ownerId: r.vehicle_owner_id
        },
        technician: r.technician,
        problem: r.problem,
        notes: r.notes,
        solution: r.solution,
        status: r.status || 'in-progress',
        entryDate: r.entry_date,
        exitDate: r.exit_date,
        owner: {
          id: r.owner_id,
          name: r.owner_name,
          cedula: r.cedula,
          phone: r.phone,
          address: r.address
        },
        // ✅ ATTACHMENT DE DATOS RELACIONADOS
        supplies: attachedSupplies,
        evidences: attachedEvidences,
      };

      // Log detallado de la primera reparación
      if (repairId === repairs[0]?.id) {
        console.log("--- 📦 Muestra Final del Objeto de Reparación (Completo) ---");
        console.log(formattedRepair);
        console.log("---------------------------------------------------------");
      }
      
      return formattedRepair;
    });

    res.json(formattedRepairs);
    console.log(`[LOG] Respuesta enviada. Total de reparaciones: ${formattedRepairs.length}`);
    console.log(`++++++++++++++++++++++++++++++++++++++++++++++++++++++++++`);
    console.log(`++++++++++++++++++++++++++++++++++++++++++++++++++++++++++`);


  } catch (err) {
    console.error("--- ❌ ERROR CARGANDO REPARACIONES COMPLETO ---");
    console.error(err);
    res.status(500).json({ ok: false, error: "Error cargando reparaciones" });
  }
});

// GET /repairsDetails/:id → devuelve reparaciones con campos correctos y AHORA INSUMOS
app.get("/repairsDetails/:id", async (req, res) => {
  try {
    console.log(` --- INICIO DE ENDPOINT: GET /repairsDetails/ ---`);
    // 1. Obtener el ID de la URL
    const { id } = req.params;
    
    // Convertir el ID a entero (asegura la seguridad y compatibilidad con SQL)
    const repairId = parseInt(id, 10); 

    if (isNaN(repairId)) {
      return res.status(400).json({ ok: false, error: "ID de reparación inválido" });
    }

    console.log(`--- 🔍 Buscando Reparación para Edición con ID: ${repairId} ---`);

    // 2. Obtener datos de la reparación principal (Repairs, Vehicles, Owners)
    const repairResult = await pool.query(`
      SELECT
        r.id, r.vehicle_id, r.technician, r.problem, r.notes, r.solution, r.status, r.entry_date, r.exit_date,
        v.id as vehicle_id_real, v.plate, v.brand, v.model, v.year, v.color, v.bin, v.owner_id as vehicle_owner_id,
        o.id as owner_id, o.name as owner_name, o.cedula, o.phone, o.address
      FROM repairs r
      JOIN vehicles v ON r.vehicle_id = v.id
      JOIN owners o ON v.owner_id = o.id
      WHERE r.id = $1
    `, [repairId]);

    const repair = repairResult.rows[0];

    if (!repair) {
      console.log(`[LOG] Reparación ID ${repairId} no encontrada.`);
      return res.status(404).json({ ok: false, error: "Reparación no encontrada" });
    }

    let suppliesMap = {};
    let evidencesMap = {};

    // 3. CONSULTA Y MAPEO DE INSUMOS (SOLO para este ID)
    console.log("--- Consultando Insumos ---");
    const suppliesResult = await pool.query(`
      SELECT id, repair_id, name, quantity, unit, cost
      FROM supplies
      WHERE repair_id = $1 
    `, [repairId]);
    
    // Mapeamos los insumos a un objeto, aunque solo habrá un 'repair_id'
    suppliesResult.rows.forEach(s => {
      if (!suppliesMap[s.repair_id]) suppliesMap[s.repair_id] = [];
      suppliesMap[s.repair_id].push({
        id: s.id, name: s.name, quantity: s.quantity, unit: s.unit, cost: parseFloat(s.cost) || 0,
      });
    });
    console.log(`[LOG] Insumos encontrados: ${suppliesResult.rows.length}`);


    // 4. CONSULTA Y MAPEO DE EVIDENCIAS (SOLO para este ID)
    console.log("--- Consultando Evidencias ---");
    const evidencesResult = await pool.query(`
      SELECT id, repair_id, type, url, description, uploaded_at
      FROM evidences
      WHERE repair_id = $1 
    `, [repairId]);
    
    // Mapeamos las evidencias a un objeto, aunque solo habrá un 'repair_id'
    evidencesResult.rows.forEach(e => {
      if (!evidencesMap[e.repair_id]) evidencesMap[e.repair_id] = [];
      evidencesMap[e.repair_id].push({
        id: e.id, type: e.type, url: e.url, description: e.description, uploadedAt: e.uploaded_at,
      });
    });
    console.log(`[LOG] Evidencias encontradas: ${evidencesResult.rows.length}`);


    // 5. Formatear y ADJUNTAR todo en el objeto final (formattedRepair)
    const formattedRepair = {
        id: repairId,
        vehicle: {
          id: repair.vehicle_id_real,
          plate: repair.plate,
          brand: repair.brand,
          model: repair.model,
          year: repair.year,
          color: repair.color,
          bin: repair.bin,
          ownerId: repair.vehicle_owner_id
        },
        technician: repair.technician,
        problem: repair.problem,
        notes: repair.notes,
        solution: repair.solution,
        status: repair.status || 'in-progress',
        entryDate: repair.entry_date,
        exitDate: repair.exit_date,
        owner: {
          id: repair.owner_id, name: repair.owner_name, cedula: repair.cedula, phone: repair.phone, address: repair.address
        },
        // Adjuntamos las listas completas
        supplies: suppliesMap[repairId] || [],
        evidences: evidencesMap[repairId] || [],
    };
    
    console.log(`[LOG] Reparación ${repairId} lista para el formulario de edición.`);

    console.log(`----------------------------------------------------------`);
    console.log(`----------------------------------------------------------`);

    res.json(formattedRepair); // <-- ¡Devuelve el objeto único y completo!

  } catch (err) {
    console.error(`--- ❌ ERROR CARGANDO REPARACIÓN ID ${req.params.id} ---`, err);
    res.status(500).json({ ok: false, error: "Error cargando la reparación para edición" });
  }
});

// GET /owners → devuelve todos los propietarios
app.get("/owners", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM owners ORDER BY id ASC");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Error cargando propietarios" });
  }
});

// PUT /repairs/:id → Actualiza una reparación existente (incluye insumos y evidencias)
app.put("/repairs/:id", async (req, res) => {
  const repairId = parseInt(req.params.id, 10);
  // Extraemos las variables del body
  const { 
    vehicle, technician, problem, solution, status, 
    entryDate, exitDate, notes, supplies, evidences 
  } = req.body;

  if (isNaN(repairId)) {
    return res.status(400).json({ ok: false, error: "ID de reparación inválido" });
  }

  console.log(`--- 🔄 INICIANDO ENDPOINT: PUT /repairs/${repairId} (ACTUALIZAR) ---`);
  
  // Usamos una transacción para asegurar que todas las operaciones se completen o ninguna
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
// TRATAMIENTO DE DATOS: Asegurar que null/undefined se manejen como NULL en SQL
    // Si exitDate viene como una cadena vacía o null del frontend, lo convertimos a null SQL
    const exitDateValue = exitDate || null;
    const solutionValue = solution || null;
    const notesValue = notes || null;

    // 1. ACTUALIZAR REPARACIÓN PRINCIPAL (repairs)
    console.log('[1/3] Actualizando registro principal...');
    // SOLUCIÓN: Usamos un formato compacto y conciso para la consulta UPDATE
    const updateRepairQuery = `UPDATE repairs SET technician = $1, problem = $2, solution = $3, status = $4, entry_date = $5, exit_date = $6, notes = $7, updated_at = NOW() WHERE id = $8 RETURNING id`;
    
    const updateResult = await client.query(updateRepairQuery, [
      technician, // $1
      problem,    // $2
      solutionValue, // $3 (Puede ser null)
      status,     // $4
      entryDate,  // $5 (Debe ser un ISO string válido)
      exitDateValue, // $6 (Puede ser null)
      notesValue, // $7 (Puede ser null)
      repairId     // $8
    ]);

    if (updateResult.rows.length === 0) {
      throw new Error("Reparación no encontrada o no actualizada");
    }

    // 2. SINCRONIZAR INSUMOS (supplies) (Mantenemos la lógica de borrar e insertar)
    console.log('[2/3] Sincronizando insumos...');
    await client.query('DELETE FROM supplies WHERE repair_id = $1', [repairId]);

    if (supplies && supplies.length > 0) {
      for (const s of supplies) {
        await client.query(
          // ¡SOLUCIÓN! Compactar el INSERT para eliminar el problema 42601
          `INSERT INTO supplies (repair_id, name, quantity, unit, cost) VALUES ($1, $2, $3, $4, $5)`,
          [repairId, s.name, s.quantity, s.unit, s.cost]
        );
      }
    }

    // 3. SINCRONIZAR EVIDENCIAS (evidences) (Mantenemos la lógica de borrar e insertar)
    console.log('[3/3] Sincronizando evidencias...');
    await client.query('DELETE FROM evidences WHERE repair_id = $1', [repairId]);

    if (evidences && evidences.length > 0) {
      for (const e of evidences) {
        // Aseguramos que 'uploadedAt' sea un valor o NOW()
        const uploadedAtValue = e.uploadedAt || new Date().toISOString(); 
        
        await client.query(
          `INSERT INTO evidences (repair_id, type, url, description, uploaded_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [repairId, e.type, e.url, e.description, uploadedAtValue]
        );
      }
    }

    // 4. Finalizar transacción
    await client.query('COMMIT');
    console.log(`[LOG] Reparación ${repairId} actualizada con éxito.`);
    res.json({ ok: true, message: "Reparación actualizada exitosamente", repairId });

  } catch (error) {
    // Si algo falla, revierte la transacción
    await client.query('ROLLBACK');
    console.error(`--- ❌ ERROR AL ACTUALIZAR REPARACIÓN ID ${repairId} ---`);
    console.error(error);
    res.status(500).json({ ok: false, error: "Error interno al actualizar la reparación" });
  } finally {
    client.release();
    console.log(`----------------------------------------------------------`);
  }
});


// PRUEBA DE BD
app.get('/test-db', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ ok: true, time: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: 'Error conectando a la BD' });
  }
});

// INICIAR SERVIDOR
app.listen(PORT, () =>
  console.log(`Server running on http://localhost:${PORT}`)
);

import React, { useState } from 'react';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Wrench, Plus, History, Car, Pencil, Loader2 } from 'lucide-react'; 
import { RepairForm } from './components/RepairForm';
import { RepairHistory } from './components/RepairHistory';
import { RepairEditForm } from './components/RepairEditForm';
import { Toaster } from './components/ui/sonner';
import { Repair } from './types/repair'; // 💡 IMPORTAR EL TIPO REPAIR COMPLETO

export default function MainApp() {
  const [activeTab, setActiveTab] = useState('history');
  
  // 1. ESTADO CAMBIADO: Almacenaremos el objeto completo de la reparación a editar
  const [editingRepairData, setEditingRepairData] = useState<Repair | null>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false); // Estado para la carga de datos

  const handleRepairSuccess = () => {
    setActiveTab('history');
  };

  // 2. FUNCIÓN DE CARGA: Realiza el fetch al nuevo endpoint /repairs/:id
  const handleEditRepair = async (repairId: string) => {
    setIsLoadingEdit(true);
    setActiveTab('edit-form'); // Cambiamos primero la pestaña para mostrar el estado de carga
    
    try {
        console.log(`[MainApp] Cargando datos para edición de ID: ${repairId}`);
        
        // Llama al nuevo endpoint que creaste en el backend (/repairs/:id)
        const res = await fetch(`http://localhost:5000/repairsDetails/${repairId}`);
        
        if (!res.ok) {
            throw new Error('Error al cargar la reparación para edición.');
        }

        // 🚀 AQUÍ SE RECIBE EL formattedRepair (con insumos y evidencias)
        const formattedRepair: Repair = await res.json(); 
        
        console.log("Datos cargados (formattedRepair):", formattedRepair);

        // Establece el estado con el objeto COMPLETO
        setEditingRepairData(formattedRepair); 

    } catch (error) {
        console.error("Error al cargar la reparación para edición:", error);
        alert('Hubo un error cargando la reparación para editar.');
        setActiveTab('history'); // Vuelve al historial en caso de error
    } finally {
        setIsLoadingEdit(false);
    }
  };

  // Función para volver al historial después de editar/cancelar
  const handleEditComplete = () => {
    setEditingRepairData(null); // Limpiamos los datos de edición
    setActiveTab('history');
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      {/* ... (código del header) ... */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary rounded-lg">
              <Wrench className="size-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Sistema de Control de Reparaciones</h1>
              <p className="text-muted-foreground">Gestión integral de reparaciones de vehículos</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          
          {/* TABS */}
          <TabsList className="w-fit">
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="size-4" /> Historial
            </TabsTrigger>

            <TabsTrigger value="new-repair" className="flex items-center gap-2">
              <Plus className="size-4" /> Nueva Reparación
            </TabsTrigger>

            {/* Habilitamos el Tab de Edición si el estado es 'edit-form' o si estamos cargando */}
            <TabsTrigger 
              value="edit-form" 
              className="flex items-center gap-2" 
              disabled={activeTab !== 'edit-form'}
            >
              {isLoadingEdit ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Cargando Datos...
                </>
              ) : (
                <>
                  <Pencil className="size-4" /> 
                  {activeTab === 'edit-form' ? 'Editando Reparación' : 'Formulario Edición'}
                </>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Tab Contents */}
          <TabsContent value="history" className="space-y-6">
            {/* 3. Pasamos la función handleEditRepair como prop onEdit */}
            <RepairHistory onEdit={handleEditRepair} />
          </TabsContent>

          <TabsContent value="new-repair" className="space-y-6">
            <RepairForm onSuccess={handleRepairSuccess} />
          </TabsContent>

          {/* PESTAÑA DE EDICIÓN */}
          <TabsContent value="edit-form" className="space-y-6">
            {isLoadingEdit ? (
                <div className="p-8 text-center text-muted-foreground">
                    <Loader2 className="size-6 animate-spin mx-auto mb-4" />
                    Cargando datos de la reparación...
                </div>
            ) : editingRepairData ? ( // 👈 ¡CLAVE! Solo renderiza si editingRepairData existe.
              <RepairEditForm 
                repair={editingRepairData} // Asegúrate de que este es el nombre de prop
                owners={[]}
                initialData={editingRepairData} // Cambiaremos la prop en RepairEditForm a initialData
                onSuccess={handleEditComplete} 
                onCancel={handleEditComplete}
              />
            ) : (
              <div className="p-8 text-center text-muted-foreground">
                Selecciona una reparación para editar desde el historial.
              </div>
            )}
          </TabsContent>

        </Tabs>
      </main>

      <Toaster />
    </div>
  );
}
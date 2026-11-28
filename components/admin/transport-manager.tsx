'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import {
  createRoute,
  updateRoute,
  deleteRoute,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  createHostelRoom,
  updateHostelRoom,
  deleteHostelRoom,
} from '@/actions/transport';

interface Option {
  value: string;
  label: string;
}

const routeColumns: CrudColumn[] = [
  { key: 'name', header: 'Route', subKey: 'driverName' },
  { key: 'vehicleLabel', header: 'Vehicle' },
  { key: 'driverPhone', header: 'Driver phone' },
  { key: 'stopLabels', header: 'Stops', type: 'array' },
  { key: 'monthlyFee', header: 'Monthly fee', type: 'currency' },
  { key: 'isActive', header: 'Active', type: 'boolean' },
];

const vehicleColumns: CrudColumn[] = [
  { key: 'number', header: 'Vehicle', subKey: 'model' },
  { key: 'capacity', header: 'Capacity', type: 'number' },
  { key: 'driverName', header: 'Driver', subKey: 'driverPhone' },
  { key: 'insuranceExpiry', header: 'Insurance expiry', type: 'date' },
  { key: 'status', header: 'Status', type: 'badge' },
];

const roomColumns: CrudColumn[] = [
  { key: 'roomNo', header: 'Room', subKey: 'block' },
  { key: 'floor', header: 'Floor', type: 'number' },
  { key: 'occupancy', header: 'Occupancy', type: 'text' },
  { key: 'monthlyFee', header: 'Monthly fee', type: 'currency' },
  { key: 'warden', header: 'Warden' },
];

export function TransportManager({ routes, vehicles, rooms }: { routes: Record<string, any>[]; vehicles: Record<string, any>[]; rooms: Record<string, any>[] }) {
  const vehicleOptions: Option[] = vehicles.map((v) => ({ value: v._id, label: `${v.number}${v.model ? ` (${v.model})` : ''}` }));

  const routeFields: CrudField[] = [
    { name: 'name', label: 'Route name', required: true, placeholder: 'Gulberg – Campus' },
    { name: 'vehicleId', label: 'Vehicle', type: 'select', options: vehicleOptions },
    { name: 'driverName', label: 'Driver name' },
    { name: 'driverPhone', label: 'Driver phone', type: 'tel' },
    { name: 'monthlyFee', label: 'Monthly fee', type: 'number', min: 0, defaultValue: 0 },
    {
      name: 'stops',
      label: 'Stops',
      type: 'json',
      rows: 6,
      placeholder: '[{"name":"Main Market","pickupTime":"07:30","dropTime":"14:30","monthlyFee":0}]',
      help: 'JSON array of stops with name, pickupTime, dropTime and monthlyFee.',
    },
    { name: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
  ];

  const vehicleFields: CrudField[] = [
    { name: 'number', label: 'Vehicle number', required: true, placeholder: 'LEA-1234' },
    { name: 'model', label: 'Model', placeholder: 'Toyota Hiace' },
    { name: 'capacity', label: 'Capacity', type: 'number', min: 1, defaultValue: 30 },
    { name: 'driverName', label: 'Driver name' },
    { name: 'driverPhone', label: 'Driver phone', type: 'tel' },
    { name: 'conductorName', label: 'Conductor name' },
    { name: 'insuranceExpiry', label: 'Insurance expiry', type: 'date' },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'maintenance', label: 'Maintenance' },
        { value: 'retired', label: 'Retired' },
      ],
    },
  ];

  const roomFields: CrudField[] = [
    { name: 'roomNo', label: 'Room number', required: true, placeholder: 'A-101' },
    { name: 'block', label: 'Block', defaultValue: 'A' },
    { name: 'floor', label: 'Floor', type: 'number', min: 0, defaultValue: 0 },
    { name: 'capacity', label: 'Capacity', type: 'number', min: 1, defaultValue: 4 },
    { name: 'monthlyFee', label: 'Monthly fee', type: 'number', min: 0, defaultValue: 0 },
    { name: 'warden', label: 'Warden' },
  ];

  return (
    <Tabs defaultValue="routes">
      <TabsList>
        <TabsTrigger value="routes">Routes ({routes.length})</TabsTrigger>
        <TabsTrigger value="vehicles">Vehicles ({vehicles.length})</TabsTrigger>
        <TabsTrigger value="rooms">Hostel ({rooms.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="routes" className="mt-4">
        <CrudManager
          entity="Routes"
          rows={routes}
          columns={routeColumns}
          fields={routeFields}
          createAction={createRoute}
          updateAction={updateRoute}
          deleteAction={deleteRoute}
          exportName="transport-routes"
          createLabel="Add route"
          emptyDescription="Create transport routes with stops and fees."
        />
      </TabsContent>
      <TabsContent value="vehicles" className="mt-4">
        <CrudManager
          entity="Vehicles"
          rows={vehicles}
          columns={vehicleColumns}
          fields={vehicleFields}
          createAction={createVehicle}
          updateAction={updateVehicle}
          deleteAction={deleteVehicle}
          exportName="vehicles"
          createLabel="Add vehicle"
          emptyDescription="Register school buses and vans."
        />
      </TabsContent>
      <TabsContent value="rooms" className="mt-4">
        <CrudManager
          entity="Hostel rooms"
          rows={rooms}
          columns={roomColumns}
          fields={roomFields}
          createAction={createHostelRoom}
          updateAction={updateHostelRoom}
          deleteAction={deleteHostelRoom}
          exportName="hostel-rooms"
          createLabel="Add room"
          emptyDescription="Create hostel rooms and track occupancy."
        />
      </TabsContent>
    </Tabs>
  );
}

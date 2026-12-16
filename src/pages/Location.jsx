import React from 'react';
import MasterPage from '../components/MasterPage';
import locationApi from '../apis/location';

const Location = () => (
    <MasterPage
        config={{
            title: 'Location Management',
            singular: 'Location',
            addButtonLabel: 'Add Location',
            displayField: 'location_code',
            api: locationApi,
            fields: [
                { key: 'location_code', label: 'Code', required: true, maxLength: 10, mono: true, placeholder: 'Please enter location code' },
                { key: 'location_name', label: 'Name', required: true, maxLength: 100, placeholder: 'Please enter location name' },
                { key: 'display_order', label: 'Display Order', type: 'number', placeholder: 'Please enter display order' },
            ],
        }}
    />
);

export default Location;

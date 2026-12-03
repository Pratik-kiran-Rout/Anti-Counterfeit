import axios from 'axios';

export const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';
export const CONTRACT_ADDRESS =
    process.env.REACT_APP_CONTRACT_ADDRESS || '0x0C778A1762BEb8878947E56966E56EC8F476ebAc';

export default axios.create({
    baseURL: API_BASE_URL
});
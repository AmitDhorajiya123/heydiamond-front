import React, { useState } from 'react';
import {
    AlertCircle, BadgeCheck, Building2, CreditCard, Eye, EyeOff,
    Loader2, Lock, Mail, MapPin, Phone, User,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import '../css/Auth.css';
import authApi from '../apis/auth';
import { useToast } from '../context/ToastContext';

const initialValues = {
    name: '', company_name: '', address: '', gst_number: '', pan_number: '',
    email: '', mobile_no: '', password: '', password_confirmation: '',
};

const Register = () => {
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [accountType, setAccountType] = useState('customer');
    const [values, setValues] = useState(initialValues);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [errors, setErrors] = useState({});
    const [generalError, setGeneralError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const updateField = (field, value) => {
        setValues((current) => ({ ...current, [field]: value }));
        setErrors((current) => current[field] ? { ...current, [field]: '' } : current);
    };

    const switchAccountType = (type) => {
        setAccountType(type);
        setErrors({});
        setGeneralError('');
    };

    const validate = () => {
        const next = {};
        if (accountType === 'customer') {
            if (!values.name.trim()) next.name = 'Full name is required.';
        } else {
            if (!values.company_name.trim()) next.company_name = 'Company name is required.';
            if (!values.address.trim()) next.address = 'Address is required.';
            if (!values.gst_number.trim()) next.gst_number = 'GST number is required.';
            else if (!/^[0-9A-Z]{15}$/.test(values.gst_number.trim().toUpperCase())) next.gst_number = 'Enter a valid 15-character GST number.';
            if (!values.pan_number.trim()) next.pan_number = 'PAN number is required.';
            else if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(values.pan_number.trim().toUpperCase())) next.pan_number = 'Enter a valid PAN number.';
            if (values.gst_number.trim().length === 15
                && values.pan_number.trim().length === 10
                && values.gst_number.trim().toUpperCase().slice(2, 12) !== values.pan_number.trim().toUpperCase()) {
                next.gst_number = 'GST Number must contain the entered PAN Number.';
            }
            if (!values.mobile_no.trim()) next.mobile_no = 'Mobile number is required.';
        }
        if (!values.email.trim()) next.email = 'Email is required.';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = 'Enter a valid email address.';
        if (!values.password) next.password = 'Password is required.';
        else if (values.password.length < 8) next.password = 'Password must be at least 8 characters.';
        if (!values.password_confirmation) next.password_confirmation = 'Please confirm your password.';
        else if (values.password !== values.password_confirmation) next.password_confirmation = 'Passwords do not match.';
        return next;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setGeneralError('');
        const nextErrors = validate();
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setSubmitting(true);
        try {
            const payload = {
                account_type: accountType,
                name: accountType === 'supplier' ? values.company_name.trim() : values.name.trim(),
                email: values.email.trim(),
                mobile_no: values.mobile_no.trim() || null,
                password: values.password,
                password_confirmation: values.password_confirmation,
            };
            if (accountType === 'supplier') {
                payload.company_name = values.company_name.trim();
                payload.address = values.address.trim();
                payload.gst_number = values.gst_number.trim().toUpperCase();
                payload.pan_number = values.pan_number.trim().toUpperCase();
            }

            const response = await authApi.register(payload);
            showToast(response?.message || 'Registration successful. Please sign in.', 'success');
            navigate('/login', { replace: true, state: { accountType } });
        } catch (error) {
            const data = error?.response?.data;
            const fieldErrors = {};
            Object.entries(data?.errors || {}).forEach(([field, messages]) => {
                fieldErrors[field] = Array.isArray(messages) ? messages[0] : String(messages);
            });
            setErrors(fieldErrors);
            setGeneralError(data?.message || 'Registration failed. Please check your details.');
        } finally {
            setSubmitting(false);
        }
    };

    const renderField = ({ id, label, icon: Icon, type = 'text', placeholder, autoComplete, maxLength, required = true, transform, multiline = false }) => {
        const FieldControl = multiline ? 'textarea' : 'input';

        return (
        <div className={`input-group${multiline ? ' business-address-field' : ''}`} key={id}>
            <label htmlFor={id}>{label}{!required && <span className="optional-label"> (Optional)</span>}</label>
            <div className="input-wrapper">
                <Icon className="input-icon" size={18} />
                <FieldControl
                    id={id}
                    name={id}
                    {...(!multiline ? { type } : { rows: 3, className: 'auth-textarea' })}
                    placeholder={placeholder}
                    value={values[id]}
                    autoComplete={autoComplete}
                    maxLength={maxLength}
                    required={required}
                    disabled={submitting}
                    onChange={(event) => updateField(id, transform ? transform(event.target.value) : event.target.value)}
                />
            </div>
            {errors[id] && <span className="error-text">{errors[id]}</span>}
        </div>
        );
    };

    const renderPasswordField = (id, label, visible, setVisible, autoComplete) => (
        <div className="input-group" key={id}>
            <label htmlFor={id}>{label}</label>
            <div className="input-wrapper">
                <Lock className="input-icon" size={18} />
                <input
                    type={visible ? 'text' : 'password'}
                    id={id}
                    name={id}
                    placeholder={`Please enter ${label.toLowerCase()}`}
                    value={values[id]}
                    autoComplete={autoComplete}
                    disabled={submitting}
                    onChange={(event) => updateField(id, event.target.value)}
                />
                <button type="button" className="toggle-password" onClick={() => setVisible(!visible)} aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
                    {visible ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
            </div>
            {errors[id] && <span className="error-text">{errors[id]}</span>}
        </div>
    );

    return (
        <div className="login-container">
            <div className="login-background" />
            <main className={`login-card register-card${accountType === 'supplier' ? ' is-supplier' : ''}`}>
                <div className="logo-container">
                    <img src="/logo.png" alt="Hey Diamond Logo" className="logo" />
                </div>

                <div className="auth-account-tabs" role="group" aria-label="Choose account type">
                    {['customer', 'supplier'].map((type) => (
                        <button
                            key={type}
                            type="button"
                            aria-pressed={accountType === type}
                            className={`auth-account-tab${accountType === type ? ' active' : ''}`}
                            onClick={() => switchAccountType(type)}
                        >
                            {type === 'customer' ? 'Customer' : 'Supplier'}
                        </button>
                    ))}
                </div>

                <h1 className="title">Create Account</h1>
                <p className="subtitle">Create your {accountType} account</p>

                {generalError && (
                    <div className="auth-alert" role="alert">
                        <AlertCircle size={18} />
                        <span>{generalError}</span>
                    </div>
                )}

                <form className={`login-form register-form${accountType === 'supplier' ? ' supplier-form' : ''}`} onSubmit={handleSubmit} noValidate>
                    {accountType === 'customer' ? renderField({ id: 'name', label: 'Full Name', icon: User, placeholder: 'Please enter full name', autoComplete: 'name' }) : (
                        <>
                            {renderField({ id: 'company_name', label: 'Company Name', icon: Building2, placeholder: 'Please enter company name', autoComplete: 'organization', maxLength: 255 })}
                            {renderField({ id: 'address', label: 'Business Address', icon: MapPin, placeholder: 'Please enter business address', autoComplete: 'street-address', maxLength: 500, multiline: true })}
                            {renderField({ id: 'gst_number', label: 'GST Number', icon: BadgeCheck, placeholder: 'Please enter GST number', maxLength: 15, autoComplete: 'off', transform: (value) => value.toUpperCase() })}
                            {renderField({ id: 'pan_number', label: 'PAN Number', icon: CreditCard, placeholder: 'Please enter PAN number', maxLength: 10, autoComplete: 'off', transform: (value) => value.toUpperCase() })}
                        </>
                    )}

                    {renderField({ id: 'email', label: 'Email Address', icon: Mail, type: 'email', placeholder: 'Please enter email address', autoComplete: 'email' })}
                    {renderField({ id: 'mobile_no', label: 'Mobile Number', icon: Phone, type: 'tel', placeholder: 'Please enter mobile number', autoComplete: 'tel', required: accountType === 'supplier' })}
                    {renderPasswordField('password', 'Password', showPassword, setShowPassword, 'new-password')}
                    {renderPasswordField('password_confirmation', 'Confirm Password', showConfirmation, setShowConfirmation, 'new-password')}

                    <button type="submit" className="submit-button register-submit" disabled={submitting}>
                        {submitting ? (
                            <span className="auth-submit-progress"><Loader2 size={18} className="spin" /> CREATING ACCOUNT...</span>
                        ) : 'CREATE ACCOUNT'}
                    </button>
                </form>

                <div className="register-link">
                    Already have an account? <Link to="/login">Sign In</Link>
                </div>
            </main>
        </div>
    );
};

export default Register;

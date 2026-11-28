import React, { useState } from 'react';
import { Mail, Lock, EyeOff, Eye, User, Phone, AlertCircle, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import '../css/Auth.css';
import authApi from '../apis/auth';
import { useToast } from '../context/ToastContext';

const Register = () => {
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [mobileNo, setMobileNo] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [errors, setErrors] = useState({});
    const [generalError, setGeneralError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const clearFieldError = (field) => {
        if (errors[field]) {
            setErrors((current) => ({ ...current, [field]: '' }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setGeneralError('');
        const newErrors = {};
        if (!name.trim()) newErrors.name = 'Full name is required.';
        if (!email.trim()) newErrors.email = 'Email is required.';
        if (!password) newErrors.password = 'Password is required.';
        else if (password.length < 8) newErrors.password = 'Password must be at least 8 characters.';
        if (!passwordConfirmation) newErrors.password_confirmation = 'Please confirm your password.';
        else if (password !== passwordConfirmation) newErrors.password_confirmation = 'Passwords do not match.';

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setSubmitting(true);

        try {
            const response = await authApi.register({
                name: name.trim(),
                email: email.trim(),
                mobile_no: mobileNo.trim() || null,
                password,
                password_confirmation: passwordConfirmation,
            });

            showToast(response?.message || 'Registration successful. Please sign in.', 'success');
            navigate('/login', { replace: true });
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

    return (
        <div className="login-container">
            <div className="login-background"></div>
            <div className="login-card">
                <div className="logo-container">
                    <img src="/logo.png" alt="Hey Diamond Logo" className="logo" />
                </div>

                <h1 className="title">Create Account</h1>
                <p className="subtitle">Create your customer account</p>

                {generalError && (
                    <div className="auth-alert" role="alert">
                        <AlertCircle size={18} />
                        <span>{generalError}</span>
                    </div>
                )}

                <form className="login-form" onSubmit={handleSubmit} noValidate>
                    <div className="input-group">
                        <label htmlFor="name">Full Name</label>
                        <div className="input-wrapper">
                            <User className="input-icon" size={18} />
                            <input
                                type="text"
                                id="name"
                                placeholder="John Doe"
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value);
                                    clearFieldError('name');
                                }}
                            />
                        </div>
                        {errors.name && <span className="error-text">{errors.name}</span>}
                    </div>

                    <div className="input-group">
                        <label htmlFor="email">Email Address</label>
                        <div className="input-wrapper">
                            <Mail className="input-icon" size={18} />
                            <input
                                type="email"
                                id="email"
                                placeholder="heydiamond111@gmail.com"
                                value={email}
                                onChange={(e) => {
                                    setEmail(e.target.value);
                                    clearFieldError('email');
                                }}
                            />
                        </div>
                        {errors.email && <span className="error-text">{errors.email}</span>}
                    </div>

                    <div className="input-group">
                        <label htmlFor="mobile_no">Mobile Number <span className="optional-label">(Optional)</span></label>
                        <div className="input-wrapper">
                            <Phone className="input-icon" size={18} />
                            <input
                                type="tel"
                                id="mobile_no"
                                placeholder="+91 98765 43210"
                                value={mobileNo}
                                autoComplete="tel"
                                disabled={submitting}
                                onChange={(e) => setMobileNo(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <div className="input-wrapper">
                            <Lock className="input-icon" size={18} />
                            <input
                                type={showPassword ? "text" : "password"}
                                id="password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                    clearFieldError('password');
                                }}
                            />
                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                            </button>
                        </div>
                        {errors.password && <span className="error-text">{errors.password}</span>}
                    </div>

                    <div className="input-group">
                        <label htmlFor="password_confirmation">Confirm Password</label>
                        <div className="input-wrapper">
                            <Lock className="input-icon" size={18} />
                            <input
                                type={showConfirmation ? 'text' : 'password'}
                                id="password_confirmation"
                                placeholder="••••••••"
                                value={passwordConfirmation}
                                autoComplete="new-password"
                                disabled={submitting}
                                onChange={(e) => {
                                    setPasswordConfirmation(e.target.value);
                                    clearFieldError('password_confirmation');
                                }}
                            />
                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setShowConfirmation(!showConfirmation)}
                                aria-label={showConfirmation ? 'Hide confirmation password' : 'Show confirmation password'}
                            >
                                {showConfirmation ? <Eye size={18} /> : <EyeOff size={18} />}
                            </button>
                        </div>
                        {errors.password_confirmation && <span className="error-text">{errors.password_confirmation}</span>}
                    </div>

                    <button type="submit" className="submit-button" disabled={submitting}>
                        {submitting ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                <Loader2 size={18} className="spin" /> CREATING ACCOUNT...
                            </span>
                        ) : 'CREATE ACCOUNT'}
                    </button>
                </form>

                <div className="register-link">
                    Already have an account? <Link to="/login">Sign In</Link>
                </div>
            </div>
        </div>
    );
};

export default Register;
